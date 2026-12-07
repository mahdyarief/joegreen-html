import { QueryTypes, Transaction } from "sequelize";
import { toUtcSql } from "../../helpers/TimeHelper";
import { PLANNING_INVENTORY as I } from "../../constants/InventoryMovementConstants";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";
import { inconsistentPlanning } from "./PlanningSavedRead";
import type { SavedPlanningGraph } from "./PlanningWriteGraph";

export const initialHeaderProgress = (processing: boolean) => ({
    stockInBundles: 0,
    stockInPcs: 0,
    stockOutBundles: 0,
    completedLaneCount: 0,
    notCompletedLaneCount: 0,
    reportStatus: processing ? I.REPORT_STATUS.ON_CHECKING : null,
});
export const initialLaneProgress = (
    plannedBundles: number,
    plannedPcs: number,
    processing: boolean,
) => ({
    plannedBundles,
    plannedPcs,
    stockInBundles: 0,
    stockInPcs: 0,
    reportStatus: processing ? I.LANE_STATUS.ON_CHECKING : null,
    stockInValidatedAt: null,
    StockInValidatedByAccountId: null,
    stockInValidationNote: null,
    validatedGapBundles: null,
    validatedGapPcs: null,
    exportStatus: processing ? I.EXPORT_STATUS.PENDING : null,
    ExportUploadId: null,
});
export const initialLineProgress = (plannedBundles: number) => ({
    plannedBundles,
    stockInBundles: 0,
    stockInPcs: 0,
});
export const initialBundleProgress = (processing: boolean) => ({
    status: processing ? I.BUNDLE_STATUS.QR_GENERATED : null,
    FileId: null,
    stockInGapAt: null,
});

/** Only internal, fixed table/field definitions call this helper; never request-controlled SQL. */
async function updateRetainedRows(
    table: string,
    rows: Array<{ id: string } & Record<string, string | number | null>>,
    transaction: Transaction,
    now: Date,
) {
    for (let offset = 0; offset < rows.length; offset += 250) {
        const chunk = rows.slice(offset, offset + 250);
        const fields = Object.keys(chunk[0]).filter((key) => key !== "id");
        const replacements: Record<string, string | number | null | string[]> =
            {
                ids: chunk.map((row) => row.id),
                now: toUtcSql(now),
            };
        chunk.forEach((row, i) => {
            replacements["id" + i] = row.id;
        });
        const assignments = fields.map((field, column) => {
            const cases = chunk.map((row, i) => {
                const key = `value${column}_${i}`;
                replacements[key] = row[field];
                return `WHEN :id${i} THEN :${key}`;
            });
            return `\`${field}\` = CASE id ${cases.join(" ")} END`;
        });
        await DB_PRIMARY.sequelize.query(
            `UPDATE ${table} SET ${assignments.join(", ")}, updatedAt = :now WHERE id IN (:ids)`,
            { transaction, type: QueryTypes.UPDATE, replacements },
        );
    }
}

/** Caller holds the Draft header lock and has verified sameGraph; retain every child identity. */
export async function initializeRetainedPlanning(
    saved: SavedPlanningGraph,
    itemsByCode: Map<string, string>,
    processing: boolean,
    transaction: Transaction,
    now: Date,
) {
    const counts = new Map<string, number>();
    for (const bundle of saved.bundles)
        counts.set(
            bundle.ProductionPlanningPoLineId,
            (counts.get(bundle.ProductionPlanningPoLineId) ?? 0) + 1,
        );
    const laneTotals = new Map<string, { bundles: number; pcs: number }>();
    for (const line of saved.lines) {
        const total = laneTotals.get(line.ProductionPlanningLaneId) ?? {
            bundles: 0,
            pcs: 0,
        };
        total.bundles += counts.get(line.id) ?? 0;
        total.pcs += line.allocatedQty;
        laneTotals.set(line.ProductionPlanningLaneId, total);
    }
    await updateRetainedRows(
        "tb_production_planning_source",
        saved.sources.map((source) => {
            const ItemId = processing
                ? itemsByCode.get(source.itemCodeSnapshot.toUpperCase())
                : null;
            if (processing && !ItemId) throw inconsistentPlanning();
            return { id: source.id, ItemId: ItemId ?? null };
        }),
        transaction,
        now,
    );
    await updateRetainedRows(
        "tb_production_planning_lane",
        saved.lanes.map((lane) => {
            const total = laneTotals.get(lane.id);
            if (!total || !total.bundles || total.bundles > P.MAX_BUNDLES)
                throw inconsistentPlanning();
            return {
                id: lane.id,
                ...initialLaneProgress(total.bundles, total.pcs, processing),
            };
        }),
        transaction,
        now,
    );
    await updateRetainedRows(
        "tb_production_planning_po_line",
        saved.lines.map((line) => ({
            id: line.id,
            ...initialLineProgress(counts.get(line.id) ?? 0),
        })),
        transaction,
        now,
    );
    // Process bundle status and code are written together by assignSavedBundleCodes.
    if (!processing)
        await updateRetainedRows(
            "tb_production_planning_bundle",
            saved.bundles.map((bundle) => ({
                id: bundle.id,
                ...initialBundleProgress(false),
            })),
            transaction,
            now,
        );
}
