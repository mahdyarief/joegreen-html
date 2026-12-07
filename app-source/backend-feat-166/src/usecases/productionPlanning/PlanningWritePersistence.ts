import { toUtcSql } from "../../helpers/TimeHelper";
import { QueryTypes, Transaction } from "sequelize";
import { v7 as uuidv7 } from "uuid";
import type { CreateProductionPlanningDto } from "../../schemas/ProductionPlanningSchema";
import type { PlanningMutationResult } from "../../types/ProductionPlanningContracts";
import type { ProductionPlanningModel } from "../../models/ProductionPlanningModel";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";
import { PLANNING_ERROR_CODE } from "../../constants/ProductionPlanningErrorConstants";
import { conflictErrorWithParams } from "../../helpers/ErrorHelper";
import {
    planningHeaderNumbering,
    reservePlanningRanges,
} from "./PlanningSequence";
import {
    captureInventoryNumbering,
    dailyBundleSequenceRequest,
    dailyPlanningBundleCode,
    InventoryNumberingContext,
} from "./PlanningInventoryNumbering";
import { resolvePlanningItems } from "./PlanningItemResolver";
import {
    initialHeaderProgress,
    initialLaneProgress,
    initialLineProgress,
    initialBundleProgress,
    initializeRetainedPlanning,
} from "./PlanningOperationalInitialization";
import type { PlanningReadActor } from "./PlanningReadAccess";
import type { preparePlanningWrite } from "./PlanningWritePreparation";
import { inconsistentPlanning } from "./PlanningSavedRead";
import {
    deletePlanningChildren,
    samePlanningGraph,
    assignSavedBundleCodes,
    SavedPlanningGraph,
} from "./PlanningWriteGraph";

/** Reject reuse of a Process key for a different action, target or submitted content. */
export const keyConflict = () => ({
    ...conflictErrorWithParams("PlanningProcessKeyConflict", {}),
    code: PLANNING_ERROR_CODE.PROCESS_KEY_CONFLICT,
});

/** Read committed replay on primary before writing or after a losing writer transaction rolls back. */
export async function replay(
    key: string,
    hash: string,
): Promise<PlanningMutationResult | null> {
    const found = await DB_PRIMARY.ProductionPlanning.findOne({
        where: { processIdempotencyKey: key },
        attributes: ["id", "code", "status", "version", "processRequestHash"],
        useMaster: true,
    });
    if (!found) return null;
    if (
        found.status !== P.STATUS.PROCESSED ||
        found.processRequestHash !== hash
    )
        throw keyConflict();
    return {
        id: found.id,
        code: found.code,
        status: found.status,
        version: found.version,
    };
}
/** Persist bounded chunks sequentially; the supplied writer retains ownership of one transaction. */
export async function bulk<T>(
    rows: T[],
    write: (chunk: T[]) => Promise<unknown>,
) {
    for (let start = 0; start < rows.length; start += 250)
        await write(rows.slice(start, start + 250));
}

/**
 * Persist summaries, graph, numbering and optional SO increments as one local mutation.
 * The caller has locked authoritative facts and owns commit/rollback. Preserve an
 * unchanged Draft graph; only Process assigns bundle codes and consumes SO remaining.
 */
export async function persistPlanningWrite(
    body: CreateProductionPlanningDto,
    graph: Awaited<ReturnType<typeof preparePlanningWrite>>,
    id: string,
    transaction: Transaction,
    actor: PlanningReadActor,
    key: string | null,
    hash: string | null,
    numbering?: ReturnType<typeof planningHeaderNumbering>,
    existing?: ProductionPlanningModel,
    saved?: SavedPlanningGraph,
    context: InventoryNumberingContext = captureInventoryNumbering(),
): Promise<PlanningMutationResult> {
    const processing = body.status === P.STATUS.PROCESSED;
    const sameGraph = !!saved && samePlanningGraph(body, graph, saved);
    // Parent/Product/Resource locks were acquired by preparation. Resolve Items before sequences/FK writes.
    const sources: Array<
        Awaited<ReturnType<typeof preparePlanningWrite>>["sources"][number] & {
            ItemId: string | null;
        }
    > = processing
        ? await resolvePlanningItems(graph.sources, transaction)
        : graph.sources.map((source) => ({ ...source, ItemId: null }));
    const itemsByCode = new Map(
        sources.flatMap((source) =>
            source.ItemId
                ? [
                      [
                          source.itemCodeSnapshot.toUpperCase(),
                          source.ItemId,
                      ] as const,
                  ]
                : [],
        ),
    );
    // Step 1: reserve sorted number ranges only after authoritative validation has succeeded.
    const bundleCounts = new Map<string, number>();
    for (const lane of body.lanes)
        for (const bundle of lane.bundles) {
            const source = graph.sourceByKey.get(bundle.sourceKey)!;
            const item = source.itemCodeSnapshot.toUpperCase();
            bundleCounts.set(item, (bundleCounts.get(item) ?? 0) + 1);
        }
    const requests = [
        ...(existing ? [] : [numbering!.request]),
        ...(processing
            ? [...bundleCounts].map(([itemCode, count]) =>
                  dailyBundleSequenceRequest(itemCode, count, context),
              )
            : []),
    ];
    const ranges = requests.length
        ? await reservePlanningRanges(requests, transaction)
        : [];
    const code = existing
        ? existing.code
        : numbering!.format(
              ranges.find((r) => r.name === P.HEADER_SEQUENCE_NAME)!.end,
          );
    const nextByItem = new Map(ranges.map((r) => [r.name, r.start]));
    const hasSo = graph.sources.some((s) => s.sourceType === "SO"),
        hasCustom = graph.sources.some((s) => s.sourceType !== "SO");
    // Step 2: save summaries with the same atomic revision as the detail graph.
    const header = {
        id,
        code,
        status: body.status,
        version: existing ? existing.version + 1 : 1,
        productionDueDate: body.productionDueDate,
        YardConfigurationId: body.YardConfigurationId,
        yardCodeSnapshot: graph.yardCode,
        sourceCategory: hasSo
            ? hasCustom
                ? P.SOURCE_CATEGORY.SALES_ORDER_CUSTOM
                : P.SOURCE_CATEGORY.SALES_ORDER_ONLY
            : P.SOURCE_CATEGORY.WITHOUT_SALES_ORDER,
        salesOrderCount: new Set(
            graph.sources.flatMap((s) =>
                s.OrderId === null ? [] : [s.OrderId],
            ),
        ).size,
        laneCount: graph.lanes.length,
        totalPcs: graph.sources.reduce((n, s) => n + s.plannedQty, 0),
        totalBundles: body.lanes.reduce((n, l) => n + l.bundles.length, 0),
        totalLengthMm: graph.sources.reduce(
            (n, s) => n + s.plannedQty * s.lengthMm,
            0,
        ),
        ...graph.volume,
        ...initialHeaderProgress(processing),
        CreatedByAccountId: actor.id,
        ProcessedByAccountId: processing ? actor.id : null,
        processedAt: processing ? context.instant : null,
        processIdempotencyKey: key,
        processRequestHash: hash,
        updatedAt: null,
    };
    if (existing) {
        const {
            id: ignoredId,
            code: ignoredCode,
            CreatedByAccountId: ignoredCreator,
            ...changes
        } = header;
        await existing.update(
            { ...changes, updatedAt: new Date() },
            { transaction },
        );
    } else await DB_PRIMARY.ProductionPlanning.create(header, { transaction });
    // Step 3: retain equivalent children or replace owned rows in FK-safe bulk order.
    if (sameGraph) {
        await initializeRetainedPlanning(
            saved!,
            itemsByCode,
            processing,
            transaction,
            context.instant,
        );
        if (processing)
            await assignSavedBundleCodes(
                saved!,
                transaction,
                nextByItem,
                context,
            );
    } else {
        if (saved) await deletePlanningChildren(id, saved, transaction);
        const pos = graph.lanes.map((l) => ({
            id: uuidv7(),
            ProductionPlanningId: id,
            ProductionPlanningLaneId: l.id as string | null,
            poType: P.PO_TYPE.REGULAR as "REGULAR" | "EXTRA",
            bcProdOrderNo: null,
            bcProductionOrderCreateStatus: null,
            updatedAt: null,
        }));
        const regularPo = new Map(
            graph.lanes.map((l, index) => [
                l.BcResourceId.toLowerCase(),
                pos[index],
            ]),
        );
        const extraPo = graph.sources.some((s) => s.sourceType === "EXTRA")
            ? {
                  id: uuidv7(),
                  ProductionPlanningId: id,
                  ProductionPlanningLaneId: null,
                  poType: P.PO_TYPE.EXTRA,
                  bcProdOrderNo: null,
                  bcProductionOrderCreateStatus: null,
                  updatedAt: null,
              }
            : null;
        if (extraPo) pos.push(extraPo);
        const laneMap = new Map(
            graph.lanes.map((l) => [l.BcResourceId.toLowerCase(), l]),
        );
        const lines = new Map<
            string,
            {
                id: string;
                ProductionPlanningPoId: string;
                ProductionPlanningSourceId: string;
                ProductionPlanningLaneId: string;
                allocatedQty: number;
                plannedBundles: number;
                stockInBundles: number;
                stockInPcs: number;
                updatedAt: null;
            }
        >();
        const bundles: Array<{
            id: string;
            ProductionPlanningPoLineId: string;
            bundleCode: string | null;
            piecesCount: number;
            status: "QR_GENERATED" | null;
            FileId: null;
            stockInGapAt: null;
            updatedAt: null;
        }> = [];
        for (const lane of body.lanes)
            for (const bundle of lane.bundles) {
                const source = graph.sourceByKey.get(bundle.sourceKey)!,
                    savedLane = laneMap.get(lane.BcResourceId.toLowerCase())!;
                const po =
                    source.sourceType === "EXTRA"
                        ? extraPo!
                        : regularPo.get(lane.BcResourceId.toLowerCase())!;
                const lineKey = JSON.stringify([po.id, source.id]);
                let line = lines.get(lineKey);
                if (!line) {
                    line = {
                        id: uuidv7(),
                        ProductionPlanningPoId: po.id,
                        ProductionPlanningSourceId: source.id,
                        ProductionPlanningLaneId: savedLane.id,
                        allocatedQty: 0,
                        ...initialLineProgress(0),
                        updatedAt: null,
                    };
                    lines.set(lineKey, line);
                }
                line.allocatedQty += bundle.piecesCount;
                line.plannedBundles += 1;
                let bundleCode: string | null = null;
                if (processing) {
                    const seqKey =
                            P.BUNDLE_SEQUENCE_PREFIX +
                            source.itemCodeSnapshot.toUpperCase(),
                        next = nextByItem.get(seqKey);
                    if (next === undefined) throw inconsistentPlanning();
                    bundleCode = dailyPlanningBundleCode(
                        source.itemCodeSnapshot,
                        next,
                        context,
                    );
                    nextByItem.set(seqKey, next + 1);
                }
                bundles.push({
                    id: uuidv7(),
                    ProductionPlanningPoLineId: line.id,
                    bundleCode,
                    piecesCount: bundle.piecesCount,
                    ...initialBundleProgress(processing),
                    updatedAt: null,
                });
            }
        await bulk(sources, (chunk) =>
            DB_PRIMARY.ProductionPlanningSource.bulkCreate(chunk, {
                transaction,
            }),
        );
        const laneTotals = new Map<string, { bundles: number; pcs: number }>();
        for (const line of lines.values()) {
            const total = laneTotals.get(line.ProductionPlanningLaneId) ?? {
                bundles: 0,
                pcs: 0,
            };
            total.bundles += line.plannedBundles;
            total.pcs += line.allocatedQty;
            laneTotals.set(line.ProductionPlanningLaneId, total);
        }
        await bulk(
            graph.lanes.map((lane) => {
                const total = laneTotals.get(lane.id);
                if (!total) throw inconsistentPlanning();
                return {
                    ...lane,
                    ...initialLaneProgress(
                        total.bundles,
                        total.pcs,
                        processing,
                    ),
                };
            }),
            (chunk) =>
                DB_PRIMARY.ProductionPlanningLane.bulkCreate(chunk, {
                    transaction,
                }),
        );
        await bulk(pos, (chunk) =>
            DB_PRIMARY.ProductionPlanningPo.bulkCreate(chunk, { transaction }),
        );
        await bulk([...lines.values()], (chunk) =>
            DB_PRIMARY.ProductionPlanningPoLine.bulkCreate(chunk, {
                transaction,
            }),
        );
        await bulk(bundles, (chunk) =>
            DB_PRIMARY.ProductionPlanningBundle.bulkCreate(chunk, {
                transaction,
            }),
        );
    }
    // Step 4: consume SO remaining once; any mismatch must roll back the entire mutation.
    if (processing && graph.counters.length) {
        const replacements: Record<string, string | number | string[]> = {
            ids: graph.counters.map((c) => c.id),
        };
        const cases: string[] = [],
            previous: string[] = [],
            quantities: string[] = [];
        graph.counters.forEach((c, i) => {
            replacements["id" + i] = c.id;
            replacements["increment" + i] = c.increment;
            replacements["previous" + i] = c.previous;
            replacements["quantity" + i] = c.quantity;
            cases.push("WHEN :id" + i + " THEN :increment" + i);
            previous.push("WHEN :id" + i + " THEN :previous" + i);
            quantities.push("WHEN :id" + i + " THEN :quantity" + i);
        });
        const [, affected] = await DB_PRIMARY.sequelize.query(
            "UPDATE tb_order_item SET qtyProductionPlanned = qtyProductionPlanned + CASE id " +
                cases.join(" ") +
                " ELSE 0 END, updatedAt = :updatedAt WHERE id IN (:ids)" +
                " AND qtyProductionPlanned = CASE id " +
                previous.join(" ") +
                " END" +
                " AND quantity = CASE id " +
                quantities.join(" ") +
                " END" +
                " AND quantity - qtyProductionPlanned >= CASE id " +
                cases.join(" ") +
                " END",
            {
                type: QueryTypes.UPDATE,
                transaction,
                replacements: { ...replacements, updatedAt: toUtcSql(new Date()) },
            },
        );
        if (affected !== graph.counters.length) throw inconsistentPlanning();
    }
    return { id, code, status: body.status, version: header.version };
}
