/**
 * Order Schemas - Validation for order-related endpoints
 */
import { z } from '../helpers/ZodHelper'
import { ITEM, PRODUCT_MASTER, ORDER } from '../constants/AppConstants'
import { matchesOrderDeliveryPeriod } from '../helpers/OrderDeliveryPeriodHelper'
import {
    listQueryFields,
    uuidField,
    paginationFields,
    optionalTrimmedQueryStringField,
} from './CommonSchema'

// ============================================
// LIST AVAILABLE PRODUCTS QUERY
// ============================================
export const ListAvailableProductsQuerySchema = listQueryFields.extend({
    ProjectId: uuidField.optional(),
    fulfillmentMethod: z.enum([
        ORDER.FULFILLMENT_METHOD.DELIVERY,
        ORDER.FULFILLMENT_METHOD.SELF_COLLECTION,
    ]).default(ORDER.FULFILLMENT_METHOD.DELIVERY),
    category: z.enum([
        PRODUCT_MASTER.CATEGORY.PANEL,
        PRODUCT_MASTER.CATEGORY.ACCESSORY,
    ]).optional(),
    status: z.enum([
        PRODUCT_MASTER.STATUS.DRAFT,
        PRODUCT_MASTER.STATUS.PUBLISHED,
        PRODUCT_MASTER.STATUS.INACTIVE,
    ]).default(PRODUCT_MASTER.STATUS.PUBLISHED),
})

export type ListAvailableProductsQueryDto = z.infer<typeof ListAvailableProductsQuerySchema>

// ============================================
// ORDER ITEM (Reusable for create/update)
// ============================================
export const OrderItemSchema = z.object({
    ProductMasterId: uuidField,
    // PANEL only, user input. Bounded because a confirmed order materialises a
    // local Item, and a length past the 4-digit slot yields a malformed item code.
    lengthMm: z.coerce.number().int().positive().max(ITEM.MAX_PANEL_LENGTH_MM).optional(),
    quantity: z.coerce.number().int().positive(),
    displayOrder: z.coerce.number().int().min(1),
})

export type OrderItemDto = z.infer<typeof OrderItemSchema>

const validateDisplayOrderSequence = (
    items: Array<{ displayOrder: number }>,
    ctx: any,
    pathPrefix: string = 'items'
) => {
    const totalItems = items.length
    const uniqueValues = new Set<number>()

    for (let i = 0; i < items.length; i++) {
        const value = items[i].displayOrder

        if (uniqueValues.has(value)) {
            ctx.addIssue({
                code: 'custom',
                path: [pathPrefix, i, 'displayOrder'],
                message: 'OrderItemDisplayOrderDuplicate',
            })
            return
        }

        // Sequence must be within 1..n, where n is the number of items.
        if (value > totalItems) {
            ctx.addIssue({
                code: 'custom',
                path: [pathPrefix],
                message: 'OrderItemDisplayOrderInvalidSequence',
            })
            return
        }

        uniqueValues.add(value)
    }

    for (let expected = 1; expected <= totalItems; expected++) {
        if (!uniqueValues.has(expected)) {
            ctx.addIssue({
                code: 'custom',
                path: [pathPrefix],
                message: 'OrderItemDisplayOrderInvalidSequence',
            })
            return
        }
    }
}

// ============================================
// ORDER ID (for path params)
// ============================================
export const OrderIdSchema = z.object({
    orderId: z.coerce.number().int().positive(),
})

export type OrderIdDto = z.infer<typeof OrderIdSchema>

export const ORDER_PRINT_DEBUG_SCENARIOS = [
    'long-content',
    'many-panels',
    'many-accessories',
    'stress-all',
    'hardening-check',
    'self-collection',
    'cancelled',
] as const

export const OrderPrintPdfQuerySchema = z.object({
    debugScenario: z.enum(ORDER_PRINT_DEBUG_SCENARIOS).optional(),
})

export type OrderPrintPdfQueryDto = z.infer<typeof OrderPrintPdfQuerySchema>

// ============================================
// SHIPPING ADDRESS (Reusable fields)
// ============================================
const optionalShippingPhoneField = z.preprocess(
    (value) => (value === '' ? null : value),
    z.string().max(30).nullable().optional()
)

export const shippingAddressFields = {
    shippingName: z.string().min(1).max(120),
    shippingCompany: z.string().min(1).max(150),
    shippingPhone: optionalShippingPhoneField,
    shippingAddress: z.string().min(1).max(500),
    postalCode: z.string().min(1).max(10),
    shippingOtherDetails: z.string().max(1000).nullable().optional(),
}

export const shippingAddressOptionalFields = {
    shippingName: z.string().min(1).max(120).nullable().optional(),
    shippingCompany: z.string().min(1).max(150).nullable().optional(),
    shippingPhone: optionalShippingPhoneField,
    shippingAddress: z.string().min(1).max(500).nullable().optional(),
    postalCode: z.string().min(1).max(10).nullable().optional(),
    shippingOtherDetails: z.string().max(1000).nullable().optional(),
}

/** Preserve omission for edits; trim case-preserved input and normalize blank bases to null. */
const customerPoBaseField = z.string({ error: 'OrderPoBaseInvalid' })
    .trim()
    .max(ORDER.CUSTOMER_PO.MAX_BASE_LENGTH, { error: 'OrderPoBaseTooLong' })
    .nullable()
    .optional()
    .transform((value) => value === '' ? null : value)

/** Null/empty means absent; delivery's conditional validation still requires a bounded count. */
const orderTruckCountField = z.preprocess(
    (value) => (value === null || value === '' ? undefined : value),
    z.coerce.number().int().min(1)
        .max(ORDER.LIMITS.MAX_TRUCK_COUNT, { error: 'OrderTruckCountTooHigh' }).optional()
)

/** Limit combined panel/accessory rows, not piece quantities or rows per category. */
const orderItemsField = z.array(OrderItemSchema).min(1)
    .max(ORDER.LIMITS.MAX_ITEMS, { error: 'OrderItemsTooMany' })

const orderDateField = z.iso.date()

// ============================================
// CREATE ORDER
// ============================================
/** Create-only mode is parsed here; server-owned PO fields are omitted and therefore stripped. */
export const CreateOrderSchema = z.object({
    // Fulfillment
    fulfillmentMethod: z.enum([
        ORDER.FULFILLMENT_METHOD.DELIVERY,
        ORDER.FULFILLMENT_METHOD.SELF_COLLECTION,
    ]).default(ORDER.FULFILLMENT_METHOD.DELIVERY),

    orderCreationMode: z.enum([
        ORDER.CREATION_MODE.COMBINE,
        ORDER.CREATION_MODE.REPEAT,
        ORDER.CREATION_MODE.SPLIT,
    ], { error: 'OrderCreationModeInvalid' }).default(ORDER.CREATION_MODE.COMBINE),

    deliveryPeriod: z.enum([
        ORDER.DELIVERY_PERIOD.DAY,
        ORDER.DELIVERY_PERIOD.WEEK,
        ORDER.DELIVERY_PERIOD.MONTH,
    ], { error: 'OrderDeliveryPeriodInvalid' }).nullable().optional(),

    // Relations
    ProjectId: uuidField.optional(),
    TruckId: uuidField.nullable().optional(),
    // Customer users are still resolved from userActive.activeProjectId.
    truckCount: orderTruckCountField,

    // Delivery option
    lorryCrane: z.boolean().nullable().default(false),

    // Delivery period (YYYY-MM-DD format)
    deliveryStartDate: orderDateField,
    deliveryEndDate: orderDateField,

    // Shipping address
    ...shippingAddressOptionalFields,

    // Customer reference
    customerPoBase: customerPoBaseField,

    // Items (at least 1 required)
    items: orderItemsField,
}).superRefine((data: any, ctx: any) => {
    const isDelivery = data.fulfillmentMethod === ORDER.FULFILLMENT_METHOD.DELIVERY
    if (!isDelivery && data.orderCreationMode === ORDER.CREATION_MODE.SPLIT) {
        ctx.addIssue({
            code: 'custom',
            path: ['orderCreationMode'],
            message: 'OrderSplitRequiresDelivery',
        })
    }
    if (!isDelivery && data.orderCreationMode === ORDER.CREATION_MODE.REPEAT) {
        ctx.addIssue({
            code: 'custom',
            path: ['orderCreationMode'],
            message: 'OrderRepeatRequiresDelivery',
        })
    }
    if (isDelivery) {
        // Format issues are continuable in Zod; do not pass malformed dates to calendar arithmetic.
        if (data.deliveryPeriod != null &&
            orderDateField.safeParse(data.deliveryStartDate).success &&
            orderDateField.safeParse(data.deliveryEndDate).success &&
            !matchesOrderDeliveryPeriod(data.deliveryStartDate, data.deliveryEndDate, data.deliveryPeriod)) {
            ctx.addIssue({
                code: 'custom',
                path: ['deliveryEndDate'],
                message: 'OrderDeliveryPeriodDateMismatch',
            })
        }
        if (!data.TruckId) {
            ctx.addIssue({
                code: 'custom',
                path: ['TruckId'],
                message: 'TruckRequiredForDelivery',
            })
        }
        if (data.truckCount == null) {
            ctx.addIssue({
                code: 'custom',
                path: ['truckCount'],
                message: 'TruckCountRequiredForDelivery',
            })
        }
        if (!data.shippingName) {
            ctx.addIssue({
                code: 'custom',
                path: ['shippingName'],
                message: 'ShippingNameRequiredForDelivery',
            })
        }
        if (!data.shippingCompany) {
            ctx.addIssue({
                code: 'custom',
                path: ['shippingCompany'],
                message: 'ShippingCompanyRequiredForDelivery',
            })
        }
        if (!data.shippingAddress) {
            ctx.addIssue({
                code: 'custom',
                path: ['shippingAddress'],
                message: 'ShippingAddressRequiredForDelivery',
            })
        }
        if (!data.postalCode) {
            ctx.addIssue({
                code: 'custom',
                path: ['postalCode'],
                message: 'PostalCodeRequiredForDelivery',
            })
        }
    }

    validateDisplayOrderSequence(data.items, ctx)

})

export type CreateOrderDto = z.infer<typeof CreateOrderSchema>

// ============================================
// UPDATE ORDER
// ============================================
/** Update one order only: create metadata is rejected, and client final PO/suffix are stripped. */
export const UpdateOrderSchema = z.object({
    orderCreationMode: z.never({ error: 'OrderCreationModeCreateOnly' }).optional(),
    deliveryPeriod: z.never({ error: 'OrderDeliveryPeriodCreateOnly' }).optional(),
    // Fulfillment
    fulfillmentMethod: z.enum([
        ORDER.FULFILLMENT_METHOD.DELIVERY,
        ORDER.FULFILLMENT_METHOD.SELF_COLLECTION,
    ]),

    // Relations
    TruckId: uuidField.nullable().optional(),
    truckCount: orderTruckCountField,

    // Delivery option
    lorryCrane: z.boolean().nullable().optional(),

    // Delivery period (YYYY-MM-DD format)
    deliveryStartDate: z.iso.date(),
    deliveryEndDate: z.iso.date(),

    // Shipping address
    ...shippingAddressOptionalFields,

    // Customer reference
    customerPoBase: customerPoBaseField,

    // Items (at least 1 required)
    items: orderItemsField,

    // Revision submit flag
    isRevisionSubmit: z.boolean().default(false),
}).superRefine((data: any, ctx: any) => {
    const isDelivery = data.fulfillmentMethod === ORDER.FULFILLMENT_METHOD.DELIVERY
    if (isDelivery) {
        if (!data.TruckId) {
            ctx.addIssue({
                code: 'custom',
                path: ['TruckId'],
                message: 'TruckRequiredForDelivery',
            })
        }
        if (data.truckCount == null) {
            ctx.addIssue({
                code: 'custom',
                path: ['truckCount'],
                message: 'TruckCountRequiredForDelivery',
            })
        }
        if (data.lorryCrane === undefined) {
            ctx.addIssue({
                code: 'custom',
                path: ['lorryCrane'],
                message: 'LorryCraneRequiredForDelivery',
            })
        }
        if (!data.shippingName) {
            ctx.addIssue({
                code: 'custom',
                path: ['shippingName'],
                message: 'ShippingNameRequiredForDelivery',
            })
        }
        if (!data.shippingCompany) {
            ctx.addIssue({
                code: 'custom',
                path: ['shippingCompany'],
                message: 'ShippingCompanyRequiredForDelivery',
            })
        }
        if (!data.shippingAddress) {
            ctx.addIssue({
                code: 'custom',
                path: ['shippingAddress'],
                message: 'ShippingAddressRequiredForDelivery',
            })
        }
        if (!data.postalCode) {
            ctx.addIssue({
                code: 'custom',
                path: ['postalCode'],
                message: 'PostalCodeRequiredForDelivery',
            })
        }
    }

    validateDisplayOrderSequence(data.items, ctx)
})

export type UpdateOrderDto = z.infer<typeof UpdateOrderSchema>

// ============================================
// UPDATE ORDER SHIPPING ADDRESS
// ============================================
export const UpdateOrderShippingAddressSchema = z.object({
    ...shippingAddressFields,
})

export type UpdateOrderShippingAddressDto = z.infer<typeof UpdateOrderShippingAddressSchema>

// ============================================
// ORDER STATUS TRANSITIONS
// ============================================
export const ApprovalActionSchema = z.object({
    action: z.enum(['approve', 'reject']),
    note: z.string().max(1000).optional(),
}).superRefine((data: any, ctx: any) => {
    if (data.action === 'reject' && (!data.note || data.note.trim() === '')) {
        ctx.addIssue({
            code: 'custom',
            message: 'RejectionReasonRequired',
            path: ['note'],
        })
    }
})

export type ApprovalActionDto = z.infer<typeof ApprovalActionSchema>

export const MarkOnDeliverySchema = z.object({
    deliveryOrderFileId: uuidField,
})

export type MarkOnDeliveryDto = z.infer<typeof MarkOnDeliverySchema>

export const MarkDeliveredSchema = z.object({
    proofOfDeliveryFileId: uuidField,
    actualDeliveryDate: z.iso.datetime(),
})

export type MarkDeliveredDto = z.infer<typeof MarkDeliveredSchema>

// ============================================
// LIST ORDERS QUERY
// ============================================
export const ListOrdersQuerySchema = listQueryFields.extend({
    status: z.enum([
        ORDER.STATUS.ORDER_CREATED,
        ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER,
        ORDER.STATUS.ORDER_SENT,
        ORDER.STATUS.ORDER_REJECTED_BY_ADMIN,
        ORDER.STATUS.ORDER_CONFIRMED,
        ORDER.STATUS.ORDER_CANCELLED,
        ORDER.STATUS.ON_DELIVERY,
        ORDER.STATUS.DELIVERED,
    ]).optional(),
    fulfillmentMethod: z.enum([
        ORDER.FULFILLMENT_METHOD.DELIVERY,
        ORDER.FULFILLMENT_METHOD.SELF_COLLECTION,
    ]).optional(),
    ProjectId: uuidField.optional(),
    projectName: optionalTrimmedQueryStringField,
    companyName: optionalTrimmedQueryStringField,
    sortBy: z.enum(['createdAt', 'projectName', 'companyName']).default('createdAt'),
    sortOrder: z.enum(['ASC', 'DESC']).default('DESC'),
})

export type ListOrdersQueryDto = z.infer<typeof ListOrdersQuerySchema>

// ============================================
// LIST ORDER STATUS LOGS QUERY
// ============================================
export const ListOrderStatusLogsQuerySchema = paginationFields.extend({
    sortBy: z.enum(['id', 'createdAt']).default('createdAt'),
    sortOrder: z.enum(['ASC', 'DESC']).default('ASC'),
})

export type ListOrderStatusLogsQueryDto = z.infer<typeof ListOrderStatusLogsQuerySchema>
