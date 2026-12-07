import { QueryTypes } from "sequelize";
import {
    conflictErrorWithParams,
    internalError,
    notFound,
} from "../../helpers/ErrorHelper";
import { PLANNING_ERROR_CODE } from "../../constants/ProductionPlanningErrorConstants";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";
import type {
    PlanningDetail,
    PlanningSavedSource,
} from "../../types/ProductionPlanningContracts";
import { checkedInteger, totalVolume } from "./PlanningArithmetic";

/** Signal that the client must reload rather than combine different planning revisions. */
export const planningChanged = () => ({
    ...conflictErrorWithParams("PlanningChanged", {}),
    code: PLANNING_ERROR_CODE.CHANGED,
});
/** Distinguish an immutable Processed target from an editable Draft revision conflict. */
export const planningNotDraft = () => ({
    ...conflictErrorWithParams("PlanningNotDraft", {}),
    code: PLANNING_ERROR_CODE.NOT_DRAFT,
});
/** Report invalid persisted invariants without silently repairing or clamping values. */
export const inconsistentPlanning = () =>
    internalError("PlanningDataInconsistent");
export const readOptions = {
    type: QueryTypes.SELECT as const,
    useMaster: true,
};
/** Normalize driver numeric values while retaining safe-integer and storage bounds. */
export const integer = (v: string | number, max = Number.MAX_SAFE_INTEGER) =>
    checkedInteger(Number(v), max);
/** Reject zero where persisted identity, quantity or capacity must be positive. */
export function positive(v: string | number, max = Number.MAX_SAFE_INTEGER) {
    const n = integer(v, max);
    if (!n) throw inconsistentPlanning();
    return n;
}
/** Preserve nullable fixed-scale DB decimals as strings, avoiding floating-point conversion. */
export function decimalString(
    value: string | null,
    places: number,
): string | null {
    if (
        value !== null &&
        !new RegExp("^\\d+\\.\\d{" + places + "}$").test(value)
    )
        throw inconsistentPlanning();
    return value;
}
/** Normalize UTC database timestamps to ISO text without treating naive DB text as local time. */
export function utc(value: Date | string | null): string | null {
    if (value === null) return null;
    const d =
        value instanceof Date
            ? value
            : new Date(
                  value.endsWith("Z") ? value : value.replace(" ", "T") + "Z",
              );
    if (!Number.isFinite(d.getTime())) throw inconsistentPlanning();
    return d.toISOString();
}
export type PlanningHeaderRow = Omit<
    PlanningDetail,
    | "sources"
    | "lanes"
    | "pos"
    | "poLines"
    | "CreatedByAccount"
    | "ProcessedByAccount"
    | "permissions"
    | "createdAt"
    | "updatedAt"
    | "processedAt"
> & {
    createdAt: Date | string;
    updatedAt: Date | string | null;
    processedAt: Date | string | null;
    creatorId: string | null;
    creatorName: string | null;
    processorId: string | null;
    processorName: string | null;
    currentYardId: string | null;
    currentYardStatus: "ACTIVE" | "INACTIVE" | null;
    currentYardCandidateId: string | null;
};

/** Read saved header facts and optional current labels; this lookup does not validate submit eligibility. */
export async function savedHeader(id: string): Promise<PlanningHeaderRow> {
    const rows = await DB_PRIMARY.sequelize.query<PlanningHeaderRow>(
        `SELECT p.id, p.code, p.status, p.version,
            DATE_FORMAT(p.productionDueDate, '%Y-%m-%d') AS productionDueDate,
            p.YardConfigurationId, p.yardCodeSnapshot AS yardCode, yc.name AS yardName,
            yc.id AS currentYardId, yc.status AS currentYardStatus, yc.YardCandidateId AS currentYardCandidateId,
            p.sourceCategory, p.salesOrderCount, p.laneCount, p.totalPcs, p.totalBundles, p.totalLengthMm,
            p.stockInBundles, p.stockInPcs, p.stockOutBundles,
            p.concreteVolumeM3, p.volumeState, p.createdAt, p.updatedAt, p.processedAt,
            creator.id AS creatorId, creator.fullName AS creatorName,
            processor.id AS processorId, processor.fullName AS processorName
         FROM tb_production_planning p
         LEFT JOIN tb_yard_configuration yc ON yc.id = p.YardConfigurationId
         LEFT JOIN tb_account creator ON creator.id = p.CreatedByAccountId AND creator.deletedAt IS NULL
         LEFT JOIN tb_account processor ON processor.id = p.ProcessedByAccountId AND processor.deletedAt IS NULL
         WHERE p.id = :id LIMIT 1`,
        { ...readOptions, replacements: { id } },
    );
    if (!rows[0]) throw notFound();
    return rows[0];
}

/** Always called after all child reads; only then may callers diagnose graph integrity. */
export async function verifyPlanningVersion(
    id: string,
    initial: { version: number; status: string },
) {
    const rows = await DB_PRIMARY.sequelize.query<{
        version: number;
        status: string;
    }>(
        "SELECT version, status FROM tb_production_planning WHERE id = :id LIMIT 1",
        { ...readOptions, replacements: { id } },
    );
    if (!rows[0]) throw notFound();
    if (
        integer(rows[0].version) !== integer(initial.version) ||
        rows[0].status !== initial.status
    )
        throw planningChanged();
}

/** Project saved summaries and lifecycle-aware action flags without exposing Process key/hash. */
export function headerProjection(
    row: PlanningHeaderRow,
    access: { canUpdate: boolean; canDelete: boolean },
) {
    const draft = row.status === P.STATUS.DRAFT;
    if (!draft && row.processedAt === null) throw inconsistentPlanning();
    return {
        id: row.id,
        code: row.code,
        status: row.status,
        version: positive(row.version, 4294967295),
        productionDueDate: row.productionDueDate,
        YardConfigurationId: row.YardConfigurationId,
        yardCode: row.yardCode,
        yardName: row.yardName,
        sourceCategory: row.sourceCategory,
        salesOrderCount: integer(row.salesOrderCount, P.MAX_SOURCES),
        laneCount: integer(row.laneCount, P.MAX_LANES),
        totalPcs: integer(row.totalPcs, P.MAX_BUNDLES * P.MAX_PCS_PER_BUNDLE),
        totalBundles: integer(row.totalBundles, P.MAX_BUNDLES),
        stockInBundles: integer(row.stockInBundles, Number(row.totalBundles)),
        stockInPcs: integer(row.stockInPcs, Number(row.totalPcs)),
        stockOutBundles: integer(
            row.stockOutBundles,
            Number(row.stockInBundles),
        ),
        totalLengthMm: integer(row.totalLengthMm),
        concreteVolumeM3: decimalString(row.concreteVolumeM3, 6),
        volumeState: row.volumeState,
        createdAt: utc(row.createdAt)!,
        updatedAt: utc(row.updatedAt),
        processedAt: utc(row.processedAt),
        CreatedByAccount:
            row.creatorId !== null && row.creatorName !== null
                ? { id: row.creatorId, fullName: row.creatorName }
                : null,
        ProcessedByAccount:
            row.processorId !== null && row.processorName !== null
                ? { id: row.processorId, fullName: row.processorName }
                : null,
        permissions: {
            canEdit: draft && access.canUpdate,
            canDelete: draft && access.canDelete,
        },
    };
}

export type SavedSourceRow = Omit<
    PlanningSavedSource,
    "Project" | "Customer" | "isDensityEstimated"
> & {
    isDensityEstimated: boolean | number;
    projectId: string | null;
    projectCode: string | null;
    projectName: string | null;
    customerId: string | null;
    customerCompany: string | null;
};
export const savedSourceColumns = `s.id, s.sourceType, s.OrderId, s.OrderItemId, s.ProductMasterId,
    s.productCodeSnapshot, s.itemCodeSnapshot, s.productNameSnapshot,
    s.lengthMm, s.plannedQty, s.thicknessMm, s.diameterMm, s.minPcsPerBundle, s.maxPcsPerBundle,
    s.widthMm, s.dryWeightPerM2, s.densityUsedKgPerM3, s.isDensityEstimated, s.concreteVolumeM3,
    o.orderCode, o.customerPoNumber, oi.displayOrder,
    pr.id AS projectId, pr.code AS projectCode, pr.name AS projectName,
    c.id AS customerId, c.company AS customerCompany`;
export const savedSourceJoins = `LEFT JOIN tb_order o ON s.sourceType = 'SO' AND o.id = s.OrderId
    LEFT JOIN tb_order_item oi ON s.sourceType = 'SO' AND oi.id = s.OrderItemId AND oi.OrderId = s.OrderId
    LEFT JOIN tb_project pr ON pr.id = o.ProjectId AND pr.deletedAt IS NULL
    LEFT JOIN tb_customer c ON c.id = pr.CustomerId AND c.deletedAt IS NULL`;
export const savedSourceOrder =
    "ORDER BY CASE s.sourceType WHEN 'SO' THEN 0 WHEN 'WITHOUT_SO' THEN 1 ELSE 2 END, s.OrderId ASC, oi.displayOrder ASC, s.id ASC";

/** Retain technical snapshots while attaching nullable current SO/Project/Customer labels. */
export function mapSavedSource(row: SavedSourceRow): PlanningSavedSource {
    return {
        id: row.id,
        sourceType: row.sourceType,
        OrderId: row.OrderId === null ? null : positive(row.OrderId),
        OrderItemId: row.OrderItemId,
        ProductMasterId: row.ProductMasterId,
        productCodeSnapshot: row.productCodeSnapshot,
        itemCodeSnapshot: row.itemCodeSnapshot,
        productNameSnapshot: row.productNameSnapshot,
        lengthMm: positive(row.lengthMm, 65535),
        plannedQty: positive(row.plannedQty, 4294967295),
        thicknessMm: positive(row.thicknessMm, 65535),
        diameterMm: integer(row.diameterMm, 255),
        minPcsPerBundle:
            row.minPcsPerBundle === null
                ? null
                : positive(row.minPcsPerBundle, 255),
        maxPcsPerBundle:
            row.maxPcsPerBundle === null
                ? null
                : positive(row.maxPcsPerBundle, 255),
        widthMm: row.widthMm === null ? null : integer(row.widthMm, 65535),
        dryWeightPerM2: decimalString(row.dryWeightPerM2, 2),
        densityUsedKgPerM3: positive(row.densityUsedKgPerM3, 65535),
        isDensityEstimated: !!row.isDensityEstimated,
        concreteVolumeM3: decimalString(row.concreteVolumeM3, 6),
        orderCode: row.orderCode,
        customerPoNumber: row.customerPoNumber,
        displayOrder:
            row.displayOrder === null ? null : positive(row.displayOrder),
        Project:
            row.projectId !== null &&
            row.projectCode !== null &&
            row.projectName !== null
                ? {
                      id: row.projectId,
                      code: row.projectCode,
                      name: row.projectName,
                  }
                : null,
        Customer:
            row.customerId !== null && row.customerCompany !== null
                ? { id: row.customerId, company: row.customerCompany }
                : null,
    };
}

/** Reconcile saved source ownership, category and normalized volumes after the final version guard. */
export function verifySourceSummary(
    header: PlanningHeaderRow,
    sources: PlanningSavedSource[],
) {
    const orderIds = new Set<number>(),
        lineIds = new Set<string>(),
        custom = new Set<string>();
    let hasCustom = false;
    for (const s of sources) {
        if (!s.itemCodeSnapshot.trim()) throw inconsistentPlanning();
        if (s.sourceType === P.SOURCE_TYPE.SO) {
            if (
                s.OrderId === null ||
                s.OrderItemId === null ||
                lineIds.has(s.OrderItemId.toLowerCase())
            )
                throw inconsistentPlanning();
            orderIds.add(s.OrderId);
            lineIds.add(s.OrderItemId.toLowerCase());
        } else {
            if (s.OrderId !== null || s.OrderItemId !== null)
                throw inconsistentPlanning();
            hasCustom = true;
            if (s.sourceType === P.SOURCE_TYPE.WITHOUT_SO) {
                const key = s.ProductMasterId.toLowerCase() + ":" + s.lengthMm;
                if (custom.has(key)) throw inconsistentPlanning();
                custom.add(key);
            }
        }
    }
    const category = orderIds.size
        ? hasCustom
            ? P.SOURCE_CATEGORY.SALES_ORDER_CUSTOM
            : P.SOURCE_CATEGORY.SALES_ORDER_ONLY
        : P.SOURCE_CATEGORY.WITHOUT_SALES_ORDER;
    let volume: ReturnType<typeof totalVolume>;
    try {
        volume = totalVolume(
            sources.map((s) => ({
                densityUsedKgPerM3: s.densityUsedKgPerM3,
                isDensityEstimated: s.isDensityEstimated,
                concreteVolumeM3: s.concreteVolumeM3,
                volumeState:
                    s.concreteVolumeM3 !== null && !s.isDensityEstimated
                        ? P.VOLUME_STATE.COMPLETE
                        : P.VOLUME_STATE.PARTIAL,
            })),
        );
    } catch (error) {
        if (
            (error as { isApiError?: boolean; num?: number })?.isApiError &&
            (error as { num: number }).num === 400
        )
            throw inconsistentPlanning();
        throw error;
    }
    if (
        orderIds.size !== integer(header.salesOrderCount) ||
        category !== header.sourceCategory ||
        volume.concreteVolumeM3 !== header.concreteVolumeM3 ||
        volume.volumeState !== header.volumeState
    )
        throw inconsistentPlanning();
}
