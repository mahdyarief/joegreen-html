import { z } from "../helpers/ZodHelper";
import {
    optionalTrimmedQueryStringField,
    paginationFields,
    uuidField,
} from "./CommonSchema";
import config from "../config/AllConfig";
import { YARD } from "../constants/YardConstants";

export const YardConfigurationParamsSchema = z.object({ id: uuidField });
export const YardStatusSchema = z.enum([
    YARD.STATUS.ACTIVE,
    YARD.STATUS.INACTIVE,
]);
/** Require whole-number pagination for SQL LIMIT and OFFSET while keeping the shared defaults. */
export const ListYardConfigurationsQuerySchema = paginationFields.extend({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(10),
    search: optionalTrimmedQueryStringField,
    status: YardStatusSchema.optional(),
});

export const YardCandidatesQuerySchema = z.object({
    search: optionalTrimmedQueryStringField,
    pageSize: z.coerce
        .number()
        .int()
        .positive()
        .max(config.env.DROPDOWN_MAX_PAGE_SIZE)
        .default(config.env.DROPDOWN_DEFAULT_PAGE_SIZE),
});
export const YardLaneCapacitySchema = z.strictObject({
    BcResourceId: uuidField,
    capacityMeters: z
        .number({ error: "YardCapacityInvalid" })
        .min(YARD.CAPACITY_MIN, { error: "YardCapacityInvalid" })
        .max(YARD.CAPACITY_MAX, { error: "YardCapacityInvalid" })
        .multipleOf(0.001, { error: "YardCapacityPrecisionInvalid" }),
});

/** A single bounded set check; report the duplicate input row for form errors. */
const laneInputs = (minimum: number) =>
    z
        .array(YardLaneCapacitySchema)
        .min(minimum)
        .max(YARD.MAX_LANES)
        .superRefine((lanes, ctx) => {
            const seen = new Set<string>();
            lanes.forEach((lane, index) => {
                const key = lane.BcResourceId.toLowerCase();
                if (seen.has(key)) {
                    ctx.addIssue({
                        code: "custom",
                        path: [index, "BcResourceId"],
                        message: "YardDuplicateLane",
                    });
                }
                seen.add(key);
            });
        });
const yardName = z
    .string()
    .trim()
    .min(1, { error: "YardNameRequired" })
    .max(YARD.NAME_MAX_LENGTH, { error: "YardNameTooLong" });
const version = z.number().int().positive().max(4294967295);

/** Validate the initial capacities before locking the candidate and checking live membership. */
export const CreateYardConfigurationSchema = z.strictObject({
    YardCandidateId: uuidField,
    membershipVersion: version,
    name: yardName,
    status: YardStatusSchema.default(YARD.STATUS.ACTIVE),
    lanes: laneInputs(1),
});
/** Accept both conflict versions. The writer checks whether an empty Lane set is valid. */
export const UpdateYardConfigurationSchema = z.strictObject({
    version,
    membershipVersion: version,
    name: yardName,
    status: YardStatusSchema,
    lanes: laneInputs(0),
});

export type YardConfigurationParamsDto = z.infer<
    typeof YardConfigurationParamsSchema
>;
export type ListYardConfigurationsQueryDto = z.infer<
    typeof ListYardConfigurationsQuerySchema
>;
export type YardCandidatesQueryDto = z.infer<typeof YardCandidatesQuerySchema>;
export type CreateYardConfigurationDto = z.infer<
    typeof CreateYardConfigurationSchema
>;
export type UpdateYardConfigurationDto = z.infer<
    typeof UpdateYardConfigurationSchema
>;
