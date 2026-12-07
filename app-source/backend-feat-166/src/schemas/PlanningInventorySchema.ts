import { z } from "../helpers/ZodHelper";
import {
    isDateRangeWithinMaxMonths,
    uuidField,
    optionalTrimmedQueryStringField,
} from "./CommonSchema";
import {
    INVENTORY_MOVEMENT as M,
    PLANNING_INVENTORY as P,
} from "../constants/InventoryMovementConstants";
import { STOCK_REPORT } from "../constants/AppConstants";
import { PRODUCTION_PLANNING } from "../constants/ProductionPlanningConstants";

/** Match Planning query validation: reject repeated/nested values and booleans before coercion. */
const queryInt = (max: number) => z.preprocess(
    (value) => typeof value === "string" || typeof value === "number" ? value : NaN,
    z.coerce.number().int().positive().max(max),
);
const pageFields = {
    page: queryInt(Number.MAX_SAFE_INTEGER).default(1),
    pageSize: queryInt(M.MAX_PAGE_SIZE).default(M.DEFAULT_PAGE_SIZE),
};
const safePage = (value: { page: number; pageSize: number }) =>
    Number.isSafeInteger((value.page - 1) * value.pageSize) &&
    Number.isSafeInteger(value.page * value.pageSize);
const paginationError = {
    path: ["page"],
    error: "StockReportPaginationInvalid",
};
const dateOnly = z.iso
    .date()
    .refine(
        (value) =>
            value >= STOCK_REPORT.MIN_DATE && value <= STOCK_REPORT.MAX_DATE,
        { error: "StockReportDateUnsupported" },
    );
const displayTimezone = z
    .string()
    .trim()
    .min(1, { error: "ReportTimezoneInvalid" })
    .max(STOCK_REPORT.TIMEZONE_MAX_LENGTH, { error: "ReportTimezoneInvalid" })
    .refine(
        (value) => {
            if (/^[+-]/.test(value)) return false;
            try {
                new Intl.DateTimeFormat("en", { timeZone: value });
                return true;
            } catch {
                return false;
            }
        },
        { error: "ReportTimezoneInvalid" },
    );

/** Lookup alone maps validation to HTTP 400; other new endpoints retain HTTP 422. */
export const PlanningInventoryLookupQuerySchema = z.object({
    code: z
        .string({ error: "InventoryBundleCodeInvalid" })
        .trim()
        .min(1, { error: "InventoryBundleCodeInvalid" })
        .max(P.BUNDLE_CODE_MAX_LENGTH, { error: "InventoryBundleCodeInvalid" }),
});

export const ListInventoryMovementsQuerySchema = z
    .object({
        ItemId: uuidField,
        search: optionalTrimmedQueryStringField,
        createdAt: dateOnly.optional(),
        timezone: displayTimezone.optional(),
        ...pageFields,
    })
    .refine(safePage, paginationError);

export const InventoryMovementSubmitSchema = z.object({
    bundleIds: z
        .array(uuidField, { error: "InventoryBundleIdsInvalid" })
        .min(1, { error: "InventoryBundleIdsInvalid" })
        .max(M.MAX_SUBMIT_BUNDLES, { error: "InventoryBundleIdsInvalid" })
        .refine(
            (ids) =>
                new Set(ids.map((id) => id.toLowerCase())).size === ids.length,
            { error: "InventoryBundleIdsInvalid" },
        ),
});

const periodFields = { dueDateFrom: dateOnly, dueDateTo: dateOnly };
function validatePeriod(
    value: { dueDateFrom: string; dueDateTo: string },
    ctx: z.RefinementCtx,
): void {
    if (value.dueDateFrom > value.dueDateTo) {
        ctx.addIssue({
            code: "custom",
            path: ["dueDateFrom"],
            message: "DateRangeInvalid",
        });
    } else if (
        !isDateRangeWithinMaxMonths(
            value.dueDateFrom,
            value.dueDateTo,
            P.REPORT_MAX_MONTHS,
        )
    ) {
        ctx.addIssue({
            code: "custom",
            path: ["dueDateTo"],
            message: "DateRangeMaxThreeMonths",
        });
    }
}
export const ProductionPlanReportSummaryQuerySchema = z
    .object(periodFields)
    .superRefine(validatePeriod);
export const ListProductionPlanReportsQuerySchema = z
    .object({ ...periodFields, ...pageFields })
    .superRefine(validatePeriod)
    .refine(safePage, paginationError);
export const ProductionPlanReportParamsSchema = z.object({ id: uuidField });
export const ProductionPlanReportLaneParamsSchema = z.object({
    id: uuidField,
    laneId: uuidField,
});
export const ValidateProductionPlanReportLaneSchema = z.object({
    note: z
        .string({ error: "PlanReportValidationNoteInvalid" })
        .trim()
        .min(1, { error: "PlanReportValidationNoteInvalid" })
        .max(P.VALIDATION_NOTE_MAX_LENGTH, {
            error: "PlanReportValidationNoteInvalid",
        }),
    expectedStockInBundles: z
        .number({ error: "PlanReportExpectedStockInInvalid" })
        .int({ error: "PlanReportExpectedStockInInvalid" })
        .min(1, { error: "PlanReportExpectedStockInInvalid" })
        .max(PRODUCTION_PLANNING.MAX_BUNDLES, {
            error: "PlanReportExpectedStockInInvalid",
        }),
});

export type PlanningInventoryLookupQueryDto = z.infer<
    typeof PlanningInventoryLookupQuerySchema
>;
export type ListInventoryMovementsQueryDto = z.infer<
    typeof ListInventoryMovementsQuerySchema
>;
export type InventoryMovementSubmitDto = z.infer<
    typeof InventoryMovementSubmitSchema
>;
export type ProductionPlanReportSummaryQueryDto = z.infer<
    typeof ProductionPlanReportSummaryQuerySchema
>;
export type ListProductionPlanReportsQueryDto = z.infer<
    typeof ListProductionPlanReportsQuerySchema
>;
export type ValidateProductionPlanReportLaneDto = z.infer<
    typeof ValidateProductionPlanReportLaneSchema
>;
