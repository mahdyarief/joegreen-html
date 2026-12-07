import { toUtcSql } from "../../helpers/TimeHelper";
import { QueryTypes, Transaction, type Attributes } from "sequelize";
import type { ProductionPlanningSourceModel } from "../../models/ProductionPlanningSourceModel";
import type { ProductionPlanningLaneModel } from "../../models/ProductionPlanningLaneModel";
import type { ProductionPlanningPoModel } from "../../models/ProductionPlanningPoModel";
import type { ProductionPlanningPoLineModel } from "../../models/ProductionPlanningPoLineModel";
import type { ProductionPlanningBundleModel } from "../../models/ProductionPlanningBundleModel";
import type { CreateProductionPlanningDto } from "../../schemas/ProductionPlanningSchema";
import type {
    preparePlanningWrite,
    WriteSource,
} from "./PlanningWritePreparation";
import {
    planningGraphSignature,
    planningSourceIdentity,
    BusinessSource,
    BusinessPlacement,
} from "./PlanningCanonical";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";
import {
    dailyPlanningBundleCode,
    InventoryNumberingContext,
} from "./PlanningInventoryNumbering";
import { inconsistentPlanning } from "./PlanningSavedRead";

export interface PlanningChildIds {
    pos: Array<{ id: string }>;
    lines: Array<{ id: string }>;
}
export interface SavedPlanningGraph extends PlanningChildIds {
    sources: Attributes<ProductionPlanningSourceModel>[];
    lanes: Attributes<ProductionPlanningLaneModel>[];
    pos: Attributes<ProductionPlanningPoModel>[];
    lines: Attributes<ProductionPlanningPoLineModel>[];
    bundles: Attributes<ProductionPlanningBundleModel>[];
}
/** Reject lookahead overflow instead of treating a truncated persisted graph as complete. */
const bounded = <T>(rows: T[], max: number): T[] => {
    if (rows.length > max) throw inconsistentPlanning();
    return rows;
};

/** The caller holds the header lock; no other planning writer may change these children. */
export async function readPlanningChildIds(
    id: string,
    transaction: Transaction,
): Promise<PlanningChildIds> {
    const pos = bounded<{ id: string }>(
        await DB_PRIMARY.ProductionPlanningPo.findAll({
            where: { ProductionPlanningId: id },
            attributes: ["id"],
            raw: true,
            transaction,
            order: [["id", "ASC"]],
            limit: P.MAX_LANES + 2,
        }),
        P.MAX_LANES + 1,
    );
    const lines = pos.length
        ? bounded<{ id: string }>(
              await DB_PRIMARY.ProductionPlanningPoLine.findAll({
                  where: { ProductionPlanningPoId: pos.map((p) => p.id) },
                  attributes: ["id"],
                  raw: true,
                  transaction,
                  order: [["id", "ASC"]],
                  limit: P.MAX_BUNDLES + 1,
              }),
              P.MAX_BUNDLES,
          )
        : [];
    return { pos, lines };
}

/**
 * Load bounded owned rows for Draft comparison/replacement under the caller's header lock.
 * These stable child reads do not replace current locking reads of SO/master/Yard facts.
 */
export async function readSavedPlanningGraph(
    id: string,
    transaction: Transaction,
): Promise<SavedPlanningGraph> {
    const sources = bounded<Attributes<ProductionPlanningSourceModel>>(
        await DB_PRIMARY.ProductionPlanningSource.findAll({
            where: { ProductionPlanningId: id },
            transaction,
            raw: true,
            order: [["id", "ASC"]],
            limit: P.MAX_SOURCES + 1,
        }),
        P.MAX_SOURCES,
    );
    const lanes = bounded<Attributes<ProductionPlanningLaneModel>>(
        await DB_PRIMARY.ProductionPlanningLane.findAll({
            where: { ProductionPlanningId: id },
            transaction,
            raw: true,
            order: [["id", "ASC"]],
            limit: P.MAX_LANES + 1,
        }),
        P.MAX_LANES,
    );
    const pos = bounded<Attributes<ProductionPlanningPoModel>>(
        await DB_PRIMARY.ProductionPlanningPo.findAll({
            where: { ProductionPlanningId: id },
            transaction,
            raw: true,
            order: [["id", "ASC"]],
            limit: P.MAX_LANES + 2,
        }),
        P.MAX_LANES + 1,
    );
    const lines = pos.length
        ? bounded<Attributes<ProductionPlanningPoLineModel>>(
              await DB_PRIMARY.ProductionPlanningPoLine.findAll({
                  where: { ProductionPlanningPoId: pos.map((p) => p.id) },
                  transaction,
                  raw: true,
                  order: [["id", "ASC"]],
                  limit: P.MAX_BUNDLES + 1,
              }),
              P.MAX_BUNDLES,
          )
        : [];
    const bundles = lines.length
        ? bounded<Attributes<ProductionPlanningBundleModel>>(
              await DB_PRIMARY.ProductionPlanningBundle.findAll({
                  where: { ProductionPlanningPoLineId: lines.map((l) => l.id) },
                  transaction,
                  raw: true,
                  order: [["id", "ASC"]],
                  limit: P.MAX_BUNDLES + 1,
              }),
              P.MAX_BUNDLES,
          )
        : [];
    return { sources, lanes, pos, lines, bundles };
}

/** Only owned IDs read under the header protocol may enter these bounded bulk deletes. */
export async function deletePlanningChildren(
    id: string,
    owned: PlanningChildIds,
    transaction: Transaction,
) {
    if (owned.lines.length)
        await DB_PRIMARY.ProductionPlanningBundle.destroy({
            where: { ProductionPlanningPoLineId: owned.lines.map((l) => l.id) },
            transaction,
        });
    if (owned.pos.length)
        await DB_PRIMARY.ProductionPlanningPoLine.destroy({
            where: { ProductionPlanningPoId: owned.pos.map((p) => p.id) },
            transaction,
        });
    await DB_PRIMARY.ProductionPlanningPo.destroy({
        where: { ProductionPlanningId: id },
        transaction,
    });
    await DB_PRIMARY.ProductionPlanningLane.destroy({
        where: { ProductionPlanningId: id },
        transaction,
    });
    await DB_PRIMARY.ProductionPlanningSource.destroy({
        where: { ProductionPlanningId: id },
        transaction,
    });
}

/** Normalize snapshot representations so equivalent driver decimals do not trigger child replacement. */
function sourceFacts(s: WriteSource): BusinessSource["snapshots"] {
    const dry =
        s.dryWeightPerM2 === null ? null : String(s.dryWeightPerM2).split(".");
    const weight =
        dry === null ? null : dry[0] + "." + (dry[1] ?? "").padEnd(2, "0");
    return [
        s.OrderId === null ? null : Number(s.OrderId),
        s.OrderItemId?.toLowerCase() ?? null,
        s.ProductMasterId.toLowerCase(),
        s.productCodeSnapshot,
        s.itemCodeSnapshot,
        s.productNameSnapshot,
        s.lengthMm,
        s.thicknessMm,
        s.diameterMm,
        s.minPcsPerBundle,
        s.maxPcsPerBundle,
        s.widthMm,
        weight,
        s.densityUsedKgPerM3,
        Boolean(s.isDensityEstimated),
        s.concreteVolumeM3,
    ];
}
/** Reconstruct demand identity from persisted facts, including Extra's physical Lane. */
function savedIdentity(s: WriteSource, resourceId?: string): string {
    return planningSourceIdentity(
        s.sourceType === "SO"
            ? {
                  sourceType: "SO",
                  OrderItemId: s.OrderItemId!,
                  sourceKey: "",
                  plannedQty: s.plannedQty,
              }
            : {
                  sourceType: s.sourceType,
                  ProductMasterId: s.ProductMasterId,
                  lengthMm: s.lengthMm,
                  sourceKey: "",
                  plannedQty: s.plannedQty,
              },
        resourceId,
    );
}

/** Stable identities, snapshots and physical multiplicity; excludes aliases, generated UUIDs and dates. */
export function samePlanningGraph(
    body: CreateProductionPlanningDto,
    graph: Awaited<ReturnType<typeof preparePlanningWrite>>,
    saved: SavedPlanningGraph,
): boolean {
    const lanes = new Map(saved.lanes.map((l) => [l.id, l]));
    const sources = new Map(saved.sources.map((s) => [s.id, s]));
    const pos = new Map(saved.pos.map((p) => [p.id, p]));
    const lines = new Map(saved.lines.map((l) => [l.id, l]));
    const origins = new Map<string, string>();
    const regularLanes = new Set<string>();
    let extraPos = 0;
    for (const po of saved.pos) {
        if (po.poType === "EXTRA") {
            if (++extraPos > 1 || po.ProductionPlanningLaneId !== null)
                throw inconsistentPlanning();
        } else {
            if (
                !po.ProductionPlanningLaneId ||
                !lanes.has(po.ProductionPlanningLaneId) ||
                regularLanes.has(po.ProductionPlanningLaneId)
            )
                throw inconsistentPlanning();
            regularLanes.add(po.ProductionPlanningLaneId);
        }
    }
    const usedPos = new Set(saved.lines.map((l) => l.ProductionPlanningPoId));
    if (
        saved.pos.some((p) => !usedPos.has(p.id)) ||
        saved.lanes.some((l) => !regularLanes.has(l.id))
    )
        throw inconsistentPlanning();
    for (const line of saved.lines) {
        const lane = lanes.get(line.ProductionPlanningLaneId),
            source = sources.get(line.ProductionPlanningSourceId);
        const po = pos.get(line.ProductionPlanningPoId);
        if (
            !lane ||
            !source ||
            !po ||
            (source.sourceType === "EXTRA"
                ? po.poType !== "EXTRA" || po.ProductionPlanningLaneId !== null
                : po.poType !== "REGULAR" ||
                  po.ProductionPlanningLaneId !== lane.id)
        )
            throw inconsistentPlanning();
        if (source.sourceType === "EXTRA") {
            const old = origins.get(source.id);
            if (old && old !== lane.BcResourceId) throw inconsistentPlanning();
            origins.set(source.id, lane.BcResourceId);
        }
    }
    const savedPlacements: BusinessPlacement[] = [];
    const lineQty = new Map<string, number>();
    for (const b of saved.bundles) {
        const line = lines.get(b.ProductionPlanningPoLineId);
        if (!line || b.bundleCode !== null) throw inconsistentPlanning();
        const source = sources.get(line.ProductionPlanningSourceId)!;
        savedPlacements.push({
            sourceIdentity: savedIdentity(source, origins.get(source.id)),
            resourceId: lanes.get(line.ProductionPlanningLaneId)!.BcResourceId,
            piecesCount: b.piecesCount,
        });
        lineQty.set(line.id, (lineQty.get(line.id) ?? 0) + b.piecesCount);
    }
    if (saved.lines.some((l) => lineQty.get(l.id) !== l.allocatedQty))
        throw inconsistentPlanning();
    const currentOrigins = new Map<string, string>();
    for (const l of body.lanes)
        for (const b of l.bundles)
            currentOrigins.set(b.sourceKey, l.BcResourceId);
    const identities = new Map(
        body.sources.map((s) => [
            s.sourceKey,
            planningSourceIdentity(s, currentOrigins.get(s.sourceKey)),
        ]),
    );
    return (
        planningGraphSignature(
            saved.sources.map((s) => ({
                identity: savedIdentity(s, origins.get(s.id)),
                plannedQty: s.plannedQty,
                snapshots: sourceFacts(s),
            })),
            savedPlacements,
            saved.lanes.map((l) => ({
                resourceId: l.BcResourceId,
                code: l.laneCodeSnapshot,
                capacityMm: l.capacityMm,
            })),
        ) ===
        planningGraphSignature(
            body.sources.map((s) => ({
                identity: identities.get(s.sourceKey)!,
                plannedQty: s.plannedQty,
                snapshots: sourceFacts(graph.sourceByKey.get(s.sourceKey)!),
            })),
            body.lanes.flatMap((l) =>
                l.bundles.map((b) => ({
                    sourceIdentity: identities.get(b.sourceKey)!,
                    resourceId: l.BcResourceId,
                    piecesCount: b.piecesCount,
                })),
            ),
            graph.lanes.map((l) => ({
                resourceId: l.BcResourceId,
                code: l.laneCodeSnapshot,
                capacityMm: l.capacityMm,
            })),
        )
    );
}

/** Update retained bundles in chunks without an INSERT path or per-bundle writes. */
export async function assignSavedBundleCodes(
    saved: SavedPlanningGraph,
    transaction: Transaction,
    next: Map<string, number>,
    context: InventoryNumberingContext,
) {
    const sources = new Map(saved.sources.map((s) => [s.id, s]));
    const lines = new Map(saved.lines.map((l) => [l.id, l]));
    for (let offset = 0; offset < saved.bundles.length; offset += 250) {
        const chunk = saved.bundles.slice(offset, offset + 250);
        const replacements: Record<string, string | string[]> = {
            ids: chunk.map((b) => b.id),
            now: toUtcSql(context.instant),
        };
        const cases = chunk.map((b, i) => {
            const source = sources.get(
                lines.get(b.ProductionPlanningPoLineId)!
                    .ProductionPlanningSourceId,
            )!;
            const key =
                    P.BUNDLE_SEQUENCE_PREFIX +
                    source.itemCodeSnapshot.toUpperCase(),
                value = next.get(key);
            if (value === undefined) throw inconsistentPlanning();
            replacements["id" + i] = b.id;
            replacements["code" + i] = dailyPlanningBundleCode(
                source.itemCodeSnapshot,
                value,
                context,
            );
            next.set(key, value + 1);
            return "WHEN :id" + i + " THEN :code" + i;
        });
        const [, affected] = await DB_PRIMARY.sequelize.query(
            "UPDATE tb_production_planning_bundle SET bundleCode = CASE id " +
                cases.join(" ") +
                " END, status = 'QR_GENERATED', FileId = NULL, stockInGapAt = NULL, updatedAt = :now WHERE id IN (:ids) AND bundleCode IS NULL",
            { transaction, type: QueryTypes.UPDATE, replacements },
        );
        if (affected !== chunk.length) throw inconsistentPlanning();
    }
}
