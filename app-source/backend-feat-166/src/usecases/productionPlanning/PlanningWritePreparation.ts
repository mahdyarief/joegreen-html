import type { OrderModel } from "../../models/OrderModel";
import type { OrderItemModel } from "../../models/OrderItemModel";
import type { ProductMasterModel } from "../../models/ProductMasterModel";
import type { YardCandidateModel } from "../../models/YardCandidateModel";
import type { YardConfigurationModel } from "../../models/YardConfigurationModel";
import type { BcResourceModel } from "../../models/BcResourceModel";
import type { YardLaneConfigurationModel } from "../../models/YardLaneConfigurationModel";
import { Transaction } from "sequelize";
import { v7 as uuidv7 } from "uuid";
import type { InferCreationAttributes } from "sequelize";
import type { CreateProductionPlanningDto } from "../../schemas/ProductionPlanningSchema";
import type { ProductionPlanningSourceModel } from "../../models/ProductionPlanningSourceModel";
import type { ProductionPlanningLaneModel } from "../../models/ProductionPlanningLaneModel";
import {
    ORDER,
    getProductionPlanningConcreteDensityKgPerM3,
    getQrBundleMinPcsByThickness,
    getQrBundleMaxPcsByThickness,
} from "../../constants/AppConstants";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";
import { PLANNING_ERROR_CODE } from "../../constants/ProductionPlanningErrorConstants";
import {
    badRequest,
    conflictErrorWithParams,
    notFound,
} from "../../helpers/ErrorHelper";
import { generateItemCode } from "../../helpers/ItemHelper";
import { validatePanelLength } from "../order/helpers/OrderValidationHelper";
import {
    capacityMillimeters,
    sourceVolume,
    totalVolume,
    checkedInteger,
} from "./PlanningArithmetic";
import { expectedBundleDivision } from "./PlanningDraftValidation";
import type { SavedPlanningGraph } from "./PlanningWriteGraph";

/** Preparation must supply every existing snapshot, including explicit null values. */
export type WriteSource = Omit<
    InferCreationAttributes<ProductionPlanningSourceModel>,
    "createdAt" | "ItemId"
> &
    Partial<
        Pick<InferCreationAttributes<ProductionPlanningSourceModel>, "ItemId">
    >;

/** Operational fields are initialized by lifecycle persistence in A2, not snapshot preparation. */
type LaneOperationalField =
    | "plannedBundles"
    | "plannedPcs"
    | "stockInBundles"
    | "stockInPcs"
    | "reportStatus"
    | "stockInValidatedAt"
    | "StockInValidatedByAccountId"
    | "stockInValidationNote"
    | "validatedGapBundles"
    | "validatedGapPcs"
    | "exportStatus"
    | "ExportUploadId";
export type WriteLane = Omit<
    InferCreationAttributes<ProductionPlanningLaneModel>,
    "createdAt" | LaneOperationalField
> &
    Partial<
        Pick<
            InferCreationAttributes<ProductionPlanningLaneModel>,
            LaneOperationalField
        >
    >;
export interface PlanningWriteDiscovery {
    lines: Array<{ id: string; OrderId: number; ProductMasterId: string }>;
    candidateId: string;
}
export interface PreviousPlanningReferences {
    saved: SavedPlanningGraph;
    yardId: string;
    candidateId: string;
}
/** Normalize UUID keys for deterministic identity maps and lock ordering. */
const lower = (s: string) => s.toLowerCase();
/**
 * Discover preliminary parent bindings before opening the writer transaction.
 * These reads choose lock targets; bindings and eligibility are rechecked under locks.
 */
export async function discoverPlanningParents(
    body: CreateProductionPlanningDto,
): Promise<PlanningWriteDiscovery> {
    const ids = body.sources.flatMap((s) =>
        s.sourceType === "SO" ? [s.OrderItemId] : [],
    );
    const [lines, yard]: [
        Array<Pick<OrderItemModel, "id" | "OrderId" | "ProductMasterId">>,
        Pick<YardConfigurationModel, "YardCandidateId"> | null,
    ] = await Promise.all([
        ids.length
            ? DB_PRIMARY.OrderItem.findAll({
                  where: { id: ids },
                  attributes: ["id", "OrderId", "ProductMasterId"],
                  useMaster: true,
              })
            : Promise.resolve([]),
        DB_PRIMARY.YardConfiguration.findByPk(body.YardConfigurationId, {
            attributes: ["YardCandidateId"],
            useMaster: true,
        }),
    ]);
    if (lines.length !== ids.length)
        throw notFound("PlanningSourceUnavailable");
    if (!yard) throw notFound();
    return {
        lines: lines.map((l) => ({
            id: l.id,
            OrderId: checkedInteger(Number(l.OrderId)),
            ProductMasterId: l.ProductMasterId,
        })),
        candidateId: yard.YardCandidateId,
    };
}

/**
 * Resolve authoritative snapshots and validate allocation under current row locks.
 * Acquire old/new references for Draft replacement in domain/key order so FK work
 * does not reverse SO, Yard or Resource writer protocols. No external I/O belongs here.
 */
export async function preparePlanningWrite(
    body: CreateProductionPlanningDto,
    discovery: PlanningWriteDiscovery,
    planningId: string,
    transaction: Transaction,
    previous?: PreviousPlanningReferences,
) {
    const lock = transaction.LOCK.UPDATE;
    // Step 1: stabilize SO ownership and remaining quantity before locking technical masters.
    const orderIds = [
        ...new Set([
            ...discovery.lines.map((l) => l.OrderId),
            ...(previous?.saved.sources.flatMap((s) =>
                s.OrderId === null ? [] : [checkedInteger(Number(s.OrderId))],
            ) ?? []),
        ]),
    ].sort((a, b) => a - b);
    const orders: OrderModel[] = orderIds.length
        ? await DB_PRIMARY.Order.findAll({
              where: { id: orderIds },
              attributes: ["id", "orderCode", "status"],
              order: [["id", "ASC"]],
              transaction,
              lock,
          })
        : [];
    const requestedOrders = new Set(discovery.lines.map((l) => l.OrderId));
    if (
        orders.filter((o) => requestedOrders.has(Number(o.id))).length !==
        requestedOrders.size
    )
        throw notFound("PlanningSourceUnavailable");
    if (
        orders.some(
            (o) =>
                requestedOrders.has(Number(o.id)) &&
                o.status !== ORDER.STATUS.ORDER_CONFIRMED,
        )
    )
        throw badRequest("PlanningSourceUnavailable");
    const allLineIds = [
        ...new Set([
            ...discovery.lines.map((l) => lower(l.id)),
            ...(previous?.saved.sources.flatMap((s) =>
                s.OrderItemId ? [lower(s.OrderItemId)] : [],
            ) ?? []),
        ]),
    ].sort();
    const lockedLines: OrderItemModel[] = allLineIds.length
        ? await DB_PRIMARY.OrderItem.findAll({
              where: { id: allLineIds },
              attributes: [
                  "id",
                  "OrderId",
                  "ProductMasterId",
                  "category",
                  "itemCode",
                  "snapProductCode",
                  "snapProductName",
                  "lengthMm",
                  "snapWidthMm",
                  "snapDryWeightPerM2",
                  "quantity",
                  "qtyProductionPlanned",
              ],
              order: [["id", "ASC"]],
              transaction,
              lock,
          })
        : [];
    const originals = new Map(discovery.lines.map((l) => [lower(l.id), l]));
    const lines = lockedLines.filter((l) => originals.has(lower(l.id)));
    for (const l of lines) {
        const old = originals.get(lower(l.id));
        if (
            !old ||
            Number(l.OrderId) !== old.OrderId ||
            lower(l.ProductMasterId) !== lower(old.ProductMasterId)
        )
            throw badRequest("PlanningSourceUnavailable");
    }
    if (lines.length !== discovery.lines.length)
        throw notFound("PlanningSourceUnavailable");
    // Step 2: lock all required masters before Yard configuration and Resource facts.
    const productIds = [
        ...new Set(
            [
                ...lines.map((l) => l.ProductMasterId),
                ...body.sources.flatMap((s) =>
                    s.sourceType !== "SO" ? [s.ProductMasterId] : [],
                ),
                ...(previous?.saved.sources.map((s) => s.ProductMasterId) ??
                    []),
            ].map(lower),
        ),
    ].sort();
    const products: ProductMasterModel[] =
        await DB_PRIMARY.ProductMaster.findAll({
            where: { id: productIds },
            attributes: [
                "id",
                "code",
                "name",
                "category",
                "status",
                "panelType",
                "thicknessMm",
                "diameterMm",
                "widthMm",
                "hollowCount",
                "wireType",
                "wiredCode",
                "dryWeightPerM2",
                "minLengthMm",
                "maxLengthMm",
                "lengthStepMm",
                "deletedAt",
            ],
            order: [["id", "ASC"]],
            transaction,
            lock,
            paranoid: false,
        });
    // Step 3: acquire every old/new Candidate before any Configuration or Resource lock.
    const candidateIds = [
        ...new Set(
            [
                discovery.candidateId,
                ...(previous ? [previous.candidateId] : []),
            ].map(lower),
        ),
    ].sort();
    // Resource publication uses the same PK order, including when a Draft changes Yard.
    const candidates: YardCandidateModel[] =
        await DB_PRIMARY.YardCandidate.findAll({
            where: { id: candidateIds },
            order: [["id", "ASC"]],
            transaction,
            lock,
        });
    const yardIds = [
        ...new Set(
            [
                body.YardConfigurationId,
                ...(previous ? [previous.yardId] : []),
            ].map(lower),
        ),
    ].sort();
    const yards: YardConfigurationModel[] =
        await DB_PRIMARY.YardConfiguration.findAll({
            where: { id: yardIds },
            order: [["id", "ASC"]],
            transaction,
            lock,
        });
    const candidate = candidates.find(
        (c) => lower(c.id) === lower(discovery.candidateId),
    );
    const yard = yards.find(
        (y) => lower(y.id) === lower(body.YardConfigurationId),
    );
    if (!candidate || !yard) throw notFound();
    if (lower(yard.YardCandidateId) !== lower(candidate.id))
        throw badRequest("PlanningLaneUnavailable");
    if (
        previous &&
        !yards.some(
            (y) =>
                lower(y.id) === lower(previous.yardId) &&
                lower(y.YardCandidateId) === lower(previous.candidateId),
        )
    )
        throw badRequest("PlanningLaneUnavailable");
    if (yard.status !== "ACTIVE") throw badRequest("PlanningYardInactive");
    // Step 4: validate selected Lane availability and capture capacity in integer millimeters.
    const resourceIds = [
        ...new Set([
            ...body.lanes.map((l) => lower(l.BcResourceId)),
            ...(previous?.saved.lanes.map((l) => lower(l.BcResourceId)) ?? []),
        ]),
    ].sort();
    const resources: BcResourceModel[] = await DB_PRIMARY.BcResource.findAll({
        where: { id: resourceIds },
        attributes: [
            "id",
            "no",
            "YardCandidateId",
            "isActiveFromBc",
            "availabilityVersion",
        ],
        order: [["id", "ASC"]],
        transaction,
        lock,
    });
    const configs: YardLaneConfigurationModel[] =
        await DB_PRIMARY.YardLaneConfiguration.findAll({
            where: { YardConfigurationId: yardIds, BcResourceId: resourceIds },
            attributes: [
                "YardConfigurationId",
                "BcResourceId",
                "capacityMeters",
                "resourceAvailabilityVersion",
            ],
            order: [
                ["BcResourceId", "ASC"],
                ["YardConfigurationId", "ASC"],
            ],
            transaction,
            lock,
        });
    const resourceMap = new Map(resources.map((r) => [lower(r.id), r]));
    const configMap = new Map(
        configs
            .filter((c) => lower(c.YardConfigurationId) === lower(yard.id))
            .map((c) => [lower(c.BcResourceId), c]),
    );
    const lanes: WriteLane[] = body.lanes.map((l) => {
        const r = resourceMap.get(lower(l.BcResourceId)),
            c = configMap.get(lower(l.BcResourceId));
        if (!r) throw notFound("PlanningLaneUnavailable");
        if (!r.isActiveFromBc || r.YardCandidateId !== yard.YardCandidateId)
            throw badRequest("PlanningLaneUnavailable");
        if (
            !c ||
            c.capacityMeters === null ||
            c.resourceAvailabilityVersion !== r.availabilityVersion
        )
            throw badRequest("PlanningLaneNeedsConfiguration");
        return {
            id: uuidv7(),
            ProductionPlanningId: planningId,
            BcResourceId: r.id,
            laneCodeSnapshot: r.no,
            capacityMm: capacityMillimeters(String(c.capacityMeters)),
            updatedAt: null,
        };
    });
    // Step 5: derive trusted source snapshots, volumes and SO increments from locked facts.
    const productMap = new Map(products.map((p) => [lower(p.id), p])),
        lineMap = new Map(lines.map((l) => [lower(l.id), l]));
    const orderMap = new Map(orders.map((o) => [Number(o.id), o]));
    const counters: Array<{
        id: string;
        quantity: number;
        previous: number;
        increment: number;
    }> = [];
    const volumes: Array<ReturnType<typeof sourceVolume>> = [];
    const sources: WriteSource[] = body.sources.map((s) => {
        const line =
            s.sourceType === "SO"
                ? lineMap.get(lower(s.OrderItemId))
                : undefined;
        const productId =
            s.sourceType === "SO" ? line?.ProductMasterId : s.ProductMasterId;
        const product = productId
            ? productMap.get(lower(productId))
            : undefined;
        if (!product || product.deletedAt)
            throw notFound("PlanningSourceUnavailable");
        if (
            product.category !== "PANEL" ||
            (s.sourceType === "SO"
                ? !line || line.category !== "PANEL"
                : product.status !== "PUBLISHED")
        )
            throw badRequest("PlanningSourceUnavailable");
        const length = s.sourceType === "SO" ? line!.lengthMm : s.lengthMm;
        if (!length) throw badRequest("PlanningSourceMetadataMissing");
        let itemCode: string;
        if (s.sourceType === "SO") {
            if (!line!.itemCode?.trim())
                throw badRequest("PlanningItemCodeMissing");
            itemCode = line!.itemCode;
            const quantity = checkedInteger(Number(line!.quantity), 4294967295),
                previous = checkedInteger(
                    Number(line!.qtyProductionPlanned),
                    4294967295,
                );
            if (previous > quantity)
                throw badRequest("PlanningDataInconsistent");
            if (s.plannedQty > quantity - previous)
                throw {
                    ...conflictErrorWithParams(
                        "PlanningRemainingInsufficient",
                        {
                            orderCode: orderMap.get(Number(line!.OrderId))!
                                .orderCode,
                            itemCode,
                            remaining: String(quantity - previous),
                        },
                    ),
                    code: PLANNING_ERROR_CODE.REMAINING_INSUFFICIENT,
                };
            counters.push({
                id: line!.id,
                quantity,
                previous,
                increment: s.plannedQty,
            });
        } else {
            validatePanelLength(
                length,
                product.minLengthMm,
                product.maxLengthMm,
                product.lengthStepMm,
            );
            itemCode = generateItemCode(product, length);
        }
        if (itemCode.length > 40 || !itemCode.trim())
            throw badRequest("PlanningItemCodeMissing");
        const thickness = product.thicknessMm,
            diameter = product.diameterMm;
        const min = getQrBundleMinPcsByThickness(thickness),
            max = getQrBundleMaxPcsByThickness(thickness);
        if (
            !thickness ||
            diameter === null ||
            (s.sourceType !== "EXTRA" && (min === null || max === null))
        )
            throw badRequest("PlanningSourceMetadataMissing");
        const width =
            s.sourceType === "SO" ? line!.snapWidthMm : product.widthMm;
        const dry =
            s.sourceType === "SO"
                ? line!.snapDryWeightPerM2
                : product.dryWeightPerM2;
        const volume = sourceVolume({
            lengthMm: length,
            plannedQty: s.plannedQty,
            widthMm: width,
            dryWeightPerM2: dry === null ? null : String(dry),
            densityKgPerM3: getProductionPlanningConcreteDensityKgPerM3(
                product.panelType,
            ),
        });
        volumes.push(volume);
        return {
            id: uuidv7(),
            ProductionPlanningId: planningId,
            sourceType: s.sourceType,
            OrderId: line ? Number(line.OrderId) : null,
            OrderItemId: line?.id ?? null,
            ProductMasterId: product.id,
            productCodeSnapshot: line ? line.snapProductCode : product.code,
            itemCodeSnapshot: itemCode,
            productNameSnapshot: line ? line.snapProductName : product.name,
            lengthMm: length,
            plannedQty: s.plannedQty,
            thicknessMm: thickness,
            diameterMm: diameter,
            minPcsPerBundle: s.sourceType === "EXTRA" ? null : min,
            maxPcsPerBundle: s.sourceType === "EXTRA" ? null : max,
            widthMm: width,
            dryWeightPerM2: dry === null ? null : String(dry),
            densityUsedKgPerM3: volume.densityUsedKgPerM3,
            isDensityEstimated: volume.isDensityEstimated,
            concreteVolumeM3: volume.concreteVolumeM3,
            updatedAt: null,
        };
    });
    // Step 6: verify whole-bundle division, compatible Lane groups, capacity and Extra rules.
    const sourceByKey = new Map(
        body.sources.map((s, i) => [s.sourceKey, sources[i]]),
    );
    const divisions = new Map<string, Map<number, number>>(),
        usage = new Map<
            string,
            { regular: number; extra: number; group: string }
        >();
    for (const l of body.lanes)
        for (const b of l.bundles) {
            const s = sourceByKey.get(b.sourceKey)!;
            const division = divisions.get(s.id) ?? new Map<number, number>();
            division.set(b.piecesCount, (division.get(b.piecesCount) ?? 0) + 1);
            divisions.set(s.id, division);
            const key = lower(l.BcResourceId),
                group = s.thicknessMm + ":" + s.diameterMm;
            const u = usage.get(key) ?? { regular: 0, extra: 0, group };
            if (u.group !== group) throw badRequest("PlanningLaneGroupInvalid");
            u[s.sourceType === "EXTRA" ? "extra" : "regular"] +=
                b.piecesCount * s.lengthMm;
            usage.set(key, u);
        }
    for (const s of sources) {
        const actual = divisions.get(s.id)!;
        if (s.sourceType === "EXTRA") {
            if (actual.size !== 1 || actual.get(s.plannedQty) !== 1)
                throw badRequest("PlanningExtraInvalid");
        } else {
            const expected = expectedBundleDivision(
                s.plannedQty,
                s.minPcsPerBundle!,
                s.maxPcsPerBundle!,
            );
            if (
                !expected ||
                expected.size !== actual.size ||
                [...expected].some(([pcs, n]) => actual.get(pcs) !== n)
            )
                throw badRequest("PlanningBundleDivisionInvalid");
        }
    }
    for (const lane of lanes) {
        const u = usage.get(lower(lane.BcResourceId))!,
            balance = lane.capacityMm - u.regular;
        if (u.regular + u.extra > lane.capacityMm)
            throw badRequest("PlanningLaneCapacityExceeded");
        if (
            !u.regular ||
            (u.extra &&
                (balance <= 0 ||
                    balance * 100 >
                        lane.capacityMm * P.EXTRA_MAX_REMAINING_PERCENT ||
                    u.extra > balance))
        )
            throw badRequest("PlanningExtraInvalid");
    }
    const volume = totalVolume(volumes);
    if (body.status === "PROCESSED" && volume.volumeState !== "COMPLETE")
        throw badRequest("PlanningVolumeIncomplete");
    return {
        sources,
        lanes,
        sourceByKey,
        counters,
        volume,
        yardCode: candidate.code,
    };
}
