/**
 * Dropdown Schemas - Query validation for dropdown endpoints
 */
import { z } from '../helpers/ZodHelper'
import { optionalTrimmedQueryStringField, uuidField } from './CommonSchema'
import { ACCOUNT, DROPDOWN_CONTEXT, ORDER, PRODUCT_MASTER, PROJECT, TRUCK } from '../constants/AppConstants'
import config from '../config/AllConfig'

/**
 * Base dropdown query - optional search and limit
 */
export const BaseDropdownQuerySchema = z.object({
    search: z.string().optional(),
    pageSize: z.coerce.number().int().positive().max(config.env.DROPDOWN_MAX_PAGE_SIZE).optional(),
})

const optionalBooleanQueryField = z.preprocess(
    (value) => {
        if (typeof value !== 'string') return value
        const trimmed = value.trim().toLowerCase()
        if (trimmed === '') return undefined
        if (trimmed === 'true') return true
        if (trimmed === 'false') return false
        return value
    },
    z.boolean().optional()
)

const optionalProjectBsoStatusQueryField = z.preprocess(
    (value) => value === '' ? undefined : value,
    z.enum([PROJECT.BSO_STATUS.IN_PROGRESS, PROJECT.BSO_STATUS.COMPLETED]).optional()
)

const optionalPermissionCodeQueryField = z.preprocess(
    (value) => {
        if (typeof value !== 'string') return value
        const trimmed = value.trim()
        return trimmed === '' ? undefined : trimmed
    },
    z.string().max(120).optional()
)

const optionalRoleSearchQueryField = z.preprocess(
    (value) => {
        if (typeof value !== 'string') return value
        const trimmed = value.trim()
        return trimmed === '' ? undefined : trimmed
    },
    z.string().max(150).optional()
)

/**
 * Roles dropdown query - optional role type filter
 */
export const RolesDropdownQuerySchema = BaseDropdownQuerySchema.extend({
    search: optionalRoleSearchQueryField,
    roleType: z.enum([ACCOUNT.TYPE.INTERNAL, ACCOUNT.TYPE.EXTERNAL]).optional(),
    permissionCode: optionalPermissionCodeQueryField,
})

/** Reuse configured dropdown bounds; selected-user lookup never bypasses use-case eligibility. */
export const ScanReportUsersDropdownQuerySchema = BaseDropdownQuerySchema.extend({
    search: optionalTrimmedQueryStringField,
    userId: uuidField.optional(),
})

/**
 * Projects dropdown query - requires CustomerId and can narrow by canonical BSO status.
 */
export const ProjectsDropdownQuerySchema = BaseDropdownQuerySchema.extend({
    CustomerId: uuidField,
    bsoStatus: optionalProjectBsoStatusQueryField,
})

/**
 * Trucks dropdown query - optional filters
 */
export const TrucksDropdownQuerySchema = BaseDropdownQuerySchema.extend({
    size: z.enum([TRUCK.SIZE.STANDARD, TRUCK.SIZE.MEDIUM, TRUCK.SIZE.LARGE]).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
    maxLoadTon: z.coerce.number().positive().optional(), // filter <= value
})

/**
 * Shared SO lookup filters. Real planning cannot override confirmed-only eligibility;
 * prototype and generic consumers retain their optional status filtering.
 */
export const OrdersDropdownQuerySchema = BaseDropdownQuerySchema.extend({
    context: z.enum([DROPDOWN_CONTEXT.PRODUCTION_PLANNING, DROPDOWN_CONTEXT.PRODUCTION_PLANNING_PROTOTYPE]).optional(),
    ProjectId: z.uuid().optional(),
    status: z.enum([
        'order_created',
        'order_rejected_by_customer',
        'order_sent',
        'order_rejected_by_admin',
        'order_confirmed',
        'order_cancelled',
        'on_delivery',
        'delivered',
    ]).optional(),
}).superRefine((data, ctx) => {
    // Reject a conflicting filter explicitly rather than silently replacing the requested status.
    if (data.context === DROPDOWN_CONTEXT.PRODUCTION_PLANNING &&
        data.status !== undefined && data.status !== ORDER.STATUS.ORDER_CONFIRMED) {
        ctx.addIssue({
            code: 'custom',
            path: ['status'],
            message: 'ProductionPlanningOrderNotConfirmed',
        })
    }
})

/**
 * Order items dropdown - order param + optional search/limit
 */
export const OrderItemsDropdownParamSchema = z.object({
    orderId: z.coerce.number().int().positive(),
})

/** Planning is opt-in; an omitted context keeps replacement lookup semantics and existing limits. */
export const OrderItemsDropdownQuerySchema = BaseDropdownQuerySchema.extend({
    context: z.enum([DROPDOWN_CONTEXT.PRODUCTION_PLANNING, DROPDOWN_CONTEXT.PRODUCTION_PLANNING_PROTOTYPE]).optional(),
})

/**
 * ProductMasters dropdown query - optional filters
 */
// Reject blank/null/array inputs before coercion so diameter zero only comes from an explicit value.
const productDimensionQueryInputSchema = z.union([z.number(), z.string().trim().min(1)])
    .transform((value) => Number(value))

export const ProductMastersDropdownQuerySchema = BaseDropdownQuerySchema.extend({
    // Planning metadata is opt-in; existing category/status filters stay independent.
    context: z.enum([DROPDOWN_CONTEXT.PRODUCTION_PLANNING]).optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'INACTIVE']).optional(),
    category: z.enum(['PANEL', 'ACCESSORY']).optional(),
    thicknessMm: productDimensionQueryInputSchema.pipe(z.number().int().min(1).max(999)).optional(),
    diameterMm: productDimensionQueryInputSchema.pipe(z.number().int().min(0).max(255)).optional(),
    availableLengthMm: productDimensionQueryInputSchema.pipe(z.number().int().min(0)).optional(),
})

/**
 * Items dropdown query - optional item search and category filter
 */
export const ItemsDropdownQuerySchema = BaseDropdownQuerySchema.extend({
    category: z
        .enum([PRODUCT_MASTER.CATEGORY.PANEL, PRODUCT_MASTER.CATEGORY.ACCESSORY])
        .optional(),
})

/**
 * BC Released Production Order Line dropdown query.
 * Optional local filters keep Create QR lookups narrow when product/item is already known.
 */
export const BcProductionOrderLinesDropdownQuerySchema = BaseDropdownQuerySchema.extend({
    ProductMasterId: uuidField.optional(),
    ItemId: uuidField.optional(),
    hasPositiveRemainingQuantity: optionalBooleanQueryField,
})

/**
 * BC Resource dropdown query for Actual Resource selection.
 */
export const BcResourcesDropdownQuerySchema = BaseDropdownQuerySchema.extend({})

// Types
export type BaseDropdownQueryDto = z.infer<typeof BaseDropdownQuerySchema>
export type RolesDropdownQueryDto = z.infer<typeof RolesDropdownQuerySchema>
export type ScanReportUsersDropdownQueryDto = z.infer<typeof ScanReportUsersDropdownQuerySchema>
export type ProjectsDropdownQueryDto = z.infer<typeof ProjectsDropdownQuerySchema>
export type TrucksDropdownQueryDto = z.infer<typeof TrucksDropdownQuerySchema>
export type OrdersDropdownQueryDto = z.infer<typeof OrdersDropdownQuerySchema>
export type OrderItemsDropdownParamDto = z.infer<typeof OrderItemsDropdownParamSchema>
export type OrderItemsDropdownQueryDto = z.infer<typeof OrderItemsDropdownQuerySchema>
export type ProductMastersDropdownQueryDto = z.infer<typeof ProductMastersDropdownQuerySchema>
export type ItemsDropdownQueryDto = z.infer<typeof ItemsDropdownQuerySchema>
export type BcProductionOrderLinesDropdownQueryDto = z.infer<typeof BcProductionOrderLinesDropdownQuerySchema>
export type BcResourcesDropdownQueryDto = z.infer<typeof BcResourcesDropdownQuerySchema>
