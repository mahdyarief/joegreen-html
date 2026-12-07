import { z } from "../helpers/ZodHelper";
import {
    uuidField,
    paginationFields,
    optionalTrimmedQueryStringField,
} from "./CommonSchema";
import config from "../config/AllConfig";
import { ITEM } from "../constants/AppConstants";
import {
    PRODUCTION_PLANNING as P,
    SALES_ORDER_PLANNING_MONITOR as M,
} from "../constants/ProductionPlanningConstants";

// Input-only validation. Authoritative eligibility/remaining/capacity belong to the atomic writer.
/** Keep positive body integers within the applicable storage/domain bound. */
const positiveInt = (max = Number.MAX_SAFE_INTEGER) =>
    z.number().int().positive().max(max);
/** Reject repeated/nested query values instead of Number(["1"]) or Number(true). */
const queryInt = (max = Number.MAX_SAFE_INTEGER) =>
    z.preprocess(
        (value) =>
            typeof value === "string" || typeof value === "number"
                ? value
                : NaN,
        z.coerce.number().int().positive().max(max),
    );
export const PlanningVersionSchema = positiveInt(4294967295);
/** Treat whitespace-only optional search input as absent before length validation. */
const trimmed = (max: number) =>
    z.preprocess(
        (value) =>
            typeof value === "string" && value.trim() === ""
                ? undefined
                : value,
        z.string().trim().max(max).optional(),
    );
/** Preserve the query convention that an empty status filter means all statuses. */
const blankEnum = <T extends z.ZodType>(schema: T) =>
    z.preprocess(
        (value) => (value === "" ? undefined : value),
        schema.optional(),
    );
/** Reject pagination whose SQL offset or page boundary exceeds safe integer arithmetic. */
const safePage = (value: { page: number; pageSize: number }) =>
    Number.isSafeInteger((value.page - 1) * value.pageSize) &&
    Number.isSafeInteger(value.page * value.pageSize);
const pageRefine = { error: "PlanningPaginationInvalid", path: ["page"] };

export const PlanningParamsSchema = z.object({ id: uuidField });
export const MonitorParamsSchema = z.object({ id: queryInt() });
export const PlanningEmptyQuerySchema = z.object({});
export const PlanningStatusSchema = z.enum([
    P.STATUS.DRAFT,
    P.STATUS.PROCESSED,
]);
export const PlanningSourceTypeSchema = z.enum([
    P.SOURCE_TYPE.SO,
    P.SOURCE_TYPE.WITHOUT_SO,
    P.SOURCE_TYPE.EXTRA,
]);
export const MonitorStatusSchema = z.enum([
    M.STATUS.NOT_PLANNED,
    M.STATUS.PARTIAL,
    M.STATUS.FULL,
]);
export const PlanningDateSchema = z.iso
    .date({ error: "PlanningDateInvalid" })
    .refine((value) => Number(value.slice(0, 4)) >= 1, {
        error: "PlanningDateInvalid",
    });

const sourceKey = z.string().trim().min(1).max(P.SOURCE_KEY_MAX_LENGTH);
const sourceBase = { sourceKey, plannedQty: positiveInt(4294967295) };
export const PlanningSourceInputSchema = z.discriminatedUnion("sourceType", [
    z.strictObject({
        ...sourceBase,
        sourceType: z.literal(P.SOURCE_TYPE.SO),
        OrderItemId: uuidField,
    }),
    z.strictObject({
        ...sourceBase,
        sourceType: z.literal(P.SOURCE_TYPE.WITHOUT_SO),
        ProductMasterId: uuidField,
        lengthMm: positiveInt(ITEM.MAX_PANEL_LENGTH_MM),
    }),
    z.strictObject({
        ...sourceBase,
        sourceType: z.literal(P.SOURCE_TYPE.EXTRA),
        ProductMasterId: uuidField,
        lengthMm: positiveInt(ITEM.MAX_PANEL_LENGTH_MM),
    }),
]);
export const PlanningBundleInputSchema = z.strictObject({
    sourceKey,
    piecesCount: positiveInt(P.MAX_PCS_PER_BUNDLE),
});
export const PlanningLaneInputSchema = z.strictObject({
    BcResourceId: uuidField,
    bundles: z.array(PlanningBundleInputSchema).min(1).max(P.MAX_BUNDLES),
});
const bodyShape = {
    status: PlanningStatusSchema,
    productionDueDate: PlanningDateSchema,
    YardConfigurationId: uuidField,
    sources: z.array(PlanningSourceInputSchema).min(1).max(P.MAX_SOURCES),
    lanes: z.array(PlanningLaneInputSchema).min(1).max(P.MAX_LANES),
};
type InputGraph = {
    sources: Array<z.infer<typeof PlanningSourceInputSchema>>;
    lanes: Array<z.infer<typeof PlanningLaneInputSchema>>;
};
/** Linear bounded payload checks retain original array paths, including identical physical bundles. */
const validateGraph = (
    data: InputGraph,
    ctx: z.core.$RefinementCtx<InputGraph>,
) => {
    const issue = (path: Array<string | number>, message: string) =>
        ctx.addIssue({ code: "custom", path, message });
    const sources = new Map<string, number>();
    const identities = new Set<string>();
    data.sources.forEach((source, index) => {
        if (sources.has(source.sourceKey))
            issue(
                ["sources", index, "sourceKey"],
                "PlanningDuplicateSourceKey",
            );
        sources.set(source.sourceKey, index);
        if (source.sourceType !== P.SOURCE_TYPE.EXTRA) {
            const identity =
                source.sourceType === P.SOURCE_TYPE.SO
                    ? "SO:" + source.OrderItemId.toLowerCase()
                    : "WITHOUT_SO:" +
                      source.ProductMasterId.toLowerCase() +
                      ":" +
                      source.lengthMm;
            if (identities.has(identity))
                issue(["sources", index], "PlanningDuplicateSource");
            identities.add(identity);
        }
    });
    const lanes = new Set<string>();
    const allocated = new Map<string, number>();
    const origins = new Map<string, Set<string>>();
    let bundleCount = 0;
    data.lanes.forEach((lane, laneIndex) => {
        const resource = lane.BcResourceId.toLowerCase();
        if (lanes.has(resource))
            issue(
                ["lanes", laneIndex, "BcResourceId"],
                "PlanningDuplicateLane",
            );
        lanes.add(resource);
        lane.bundles.forEach((bundle, index) => {
            bundleCount++;
            if (!sources.has(bundle.sourceKey))
                issue(
                    ["lanes", laneIndex, "bundles", index, "sourceKey"],
                    "PlanningUnknownSourceKey",
                );
            allocated.set(
                bundle.sourceKey,
                (allocated.get(bundle.sourceKey) ?? 0) + bundle.piecesCount,
            );
            const set = origins.get(bundle.sourceKey) ?? new Set<string>();
            set.add(resource);
            origins.set(bundle.sourceKey, set);
        });
    });
    if (bundleCount > P.MAX_BUNDLES)
        issue(["lanes"], "PlanningBundleLimitExceeded");
    const extraIdentities = new Set<string>();
    data.sources.forEach((source, index) => {
        if ((allocated.get(source.sourceKey) ?? 0) !== source.plannedQty)
            issue(["sources", index, "plannedQty"], "PlanningQuantityMismatch");
        if (source.sourceType === P.SOURCE_TYPE.EXTRA) {
            const sourceOrigins = origins.get(source.sourceKey);
            if (sourceOrigins?.size !== 1)
                issue(["sources", index], "PlanningExtraOriginInvalid");
            else {
                const identity =
                    source.ProductMasterId.toLowerCase() +
                    ":" +
                    source.lengthMm +
                    ":" +
                    [...sourceOrigins][0];
                if (extraIdentities.has(identity))
                    issue(["sources", index], "PlanningDuplicateSource");
                extraIdentities.add(identity);
            }
        }
    });
};
export const CreateProductionPlanningSchema = z
    .strictObject(bodyShape)
    .superRefine(validateGraph);
export const UpdateProductionPlanningSchema = z
    .strictObject({ ...bodyShape, version: PlanningVersionSchema })
    .superRefine(validateGraph);
/** HTTP headers are case-insensitive; Express exposes the lowercase name. Never accept a body key. */
export const PlanningProcessHeadersSchema = z.object({
    "idempotency-key": uuidField.optional(),
});
export const PlanningWriteSubmissionSchema = z
    .object({
        body: CreateProductionPlanningSchema,
        headers: PlanningProcessHeadersSchema,
    })
    .superRefine((data, ctx) => {
        if (
            data.body.status === P.STATUS.PROCESSED &&
            !data.headers["idempotency-key"]
        )
            ctx.addIssue({
                code: "custom",
                path: ["headers", "idempotency-key"],
                message: "PlanningProcessKeyRequired",
            });
    });
export const PlanningUpdateSubmissionSchema = z
    .object({
        body: UpdateProductionPlanningSchema,
        headers: PlanningProcessHeadersSchema,
    })
    .superRefine((data, ctx) => {
        if (
            data.body.status === P.STATUS.PROCESSED &&
            !data.headers["idempotency-key"]
        )
            ctx.addIssue({
                code: "custom",
                path: ["headers", "idempotency-key"],
                message: "PlanningProcessKeyRequired",
            });
    });

const pageShape = {
    page: queryInt().default(1),
    pageSize: queryInt(100).default(10),
};
const candidatePage = (max = Number.MAX_SAFE_INTEGER) =>
    z.preprocess(
        (value) => typeof value === "string" || typeof value === "number" ? value : NaN,
        z.coerce.number({ error: "PlanningPaginationInvalid" })
            .int({ error: "PlanningPaginationInvalid" })
            .positive({ error: "PlanningPaginationInvalid" })
            .max(max, { error: "PlanningPaginationInvalid" }),
    );
export const PlanningCandidatesQuerySchema = z
    .object({
        page: candidatePage().default(1),
        pageSize: candidatePage(100).default(10),
        productionDueDate: PlanningDateSchema,
        selectionMode: z.enum([
            P.CANDIDATE_MODE.NORMAL,
            P.CANDIDATE_MODE.URGENT,
        ], { error: "PlanningSelectionModeInvalid" }),
        search: z.preprocess(
            (value) => typeof value === "string" ? value.trim() || undefined : value,
            z.string({ error: "PlanningCandidateSearchInvalid" })
                .max(150, { error: "PlanningCandidateSearchInvalid" }).optional(),
        ),
    })
    .refine(safePage, pageRefine);
export type PlanningCandidatesQueryDto = z.infer<
    typeof PlanningCandidatesQuerySchema
>;
export const ListProductionPlanningsQuerySchema = paginationFields
    .extend({
        ...pageShape,
        search: optionalTrimmedQueryStringField,
        itemCode: trimmed(40),
        YardConfigurationId: uuidField.optional(),
        sourceCategory: z
            .enum([
                P.SOURCE_CATEGORY.SALES_ORDER_ONLY,
                P.SOURCE_CATEGORY.SALES_ORDER_CUSTOM,
                P.SOURCE_CATEGORY.WITHOUT_SALES_ORDER,
            ])
            .optional(),
        status: PlanningStatusSchema.optional(),
    })
    .refine(safePage, pageRefine);
export const PlanningBundlesQuerySchema = z
    .object({
        ...pageShape,
        version: queryInt(4294967295),
        search: optionalTrimmedQueryStringField,
        sourceType: PlanningSourceTypeSchema.optional(),
    })
    .refine(safePage, pageRefine);
export const DeleteProductionPlanningQuerySchema = z.object({
    version: queryInt(4294967295),
});
const dropdownSize = queryInt(config.env.DROPDOWN_MAX_PAGE_SIZE).default(
    config.env.DROPDOWN_DEFAULT_PAGE_SIZE,
);
export const PlanningYardsQuerySchema = z.object({
    search: optionalTrimmedQueryStringField,
    pageSize: dropdownSize,
});
export const PlanningHistoricalYardsQuerySchema = z.object({
    search: trimmed(20),
    pageSize: dropdownSize,
});
export const ListPlanningMonitorQuerySchema = z
    .object({
        ...pageShape,
        search: optionalTrimmedQueryStringField,
        companyName: optionalTrimmedQueryStringField,
        projectName: optionalTrimmedQueryStringField,
        planningStatus: blankEnum(MonitorStatusSchema),
    })
    .refine(safePage, pageRefine);
export const PlanningMonitorLinesQuerySchema = z
    .object({
        page: queryInt().default(1),
        pageSize: queryInt(M.MAX_LINES_PAGE_SIZE).default(
            M.DEFAULT_LINES_PAGE_SIZE,
        ),
        itemCode: trimmed(40),
        planningStatus: blankEnum(MonitorStatusSchema),
    })
    .refine(safePage, pageRefine);

export type CreateProductionPlanningDto = z.infer<
    typeof CreateProductionPlanningSchema
>;
export type UpdateProductionPlanningDto = z.infer<
    typeof UpdateProductionPlanningSchema
>;
export type PlanningSourceInputDto = z.infer<typeof PlanningSourceInputSchema>;
export type ListProductionPlanningsQueryDto = z.infer<
    typeof ListProductionPlanningsQuerySchema
>;
export type PlanningBundlesQueryDto = z.infer<
    typeof PlanningBundlesQuerySchema
>;
export type PlanningYardsQueryDto = z.infer<typeof PlanningYardsQuerySchema>;
export type PlanningHistoricalYardsQueryDto = z.infer<
    typeof PlanningHistoricalYardsQuerySchema
>;
export type ListPlanningMonitorQueryDto = z.infer<
    typeof ListPlanningMonitorQuerySchema
>;
export type PlanningMonitorLinesQueryDto = z.infer<
    typeof PlanningMonitorLinesQuerySchema
>;
