/**
 * Stock Movement Schemas - Request validation for history, scans, undo, and backfill
 */
import { z } from '../helpers/ZodHelper'
import { listQueryFields, uuidField } from './CommonSchema'
import { STOCK_MOVEMENT } from '../constants/AppConstants'

export const StockMovementIdParamSchema = z.object({
    stockMovementId: z.coerce.number().int().positive(),
})

export type StockMovementIdParamDto = z.infer<typeof StockMovementIdParamSchema>

// ============================================
// LIST QUERY
// ============================================
export const ListStockMovementsQuerySchema = listQueryFields.extend({
    ItemId: uuidField.optional(),
    movementType: z.enum([STOCK_MOVEMENT.TYPE.IN, STOCK_MOVEMENT.TYPE.OUT]).optional(),
    refType: z.enum([
        STOCK_MOVEMENT.REF_TYPE.BATCH,
        STOCK_MOVEMENT.REF_TYPE.ORDER_ITEM,
        STOCK_MOVEMENT.REF_TYPE.MANUAL,
        STOCK_MOVEMENT.REF_TYPE.REPACKING,
    ]).optional(),
    RefId: z.string().min(1).optional(),
    createdAt: z.iso.date().optional(),
    timezone: z.string().min(1).optional(),
})

export type ListStockMovementsQueryDto = z.infer<typeof ListStockMovementsQuerySchema>

export const UndoStockMovementSchema = z.strictObject({
    reasonCode: z.enum(STOCK_MOVEMENT.UNDO_REASON),
    note: z.string().trim().max(STOCK_MOVEMENT.FIELD_MAX_LENGTH.UNDO_NOTE)
        .nullish().transform((value) => value || null),
})

export type UndoStockMovementDto = z.infer<typeof UndoStockMovementSchema>

export const BackfillStockMovementCodesSchema = z.strictObject({
    limit: z.number().int().min(1).max(STOCK_MOVEMENT.BACKFILL_MAX_LIMIT)
        .default(STOCK_MOVEMENT.BACKFILL_DEFAULT_LIMIT),
})

export type BackfillStockMovementCodesDto = z.infer<typeof BackfillStockMovementCodesSchema>

// ============================================
// STOCK IN BODY
// ============================================
export const StockInSchema = z.object({
    bundleIds: z.array(uuidField).min(1).max(STOCK_MOVEMENT.MAX_BUNDLE_IDS_PER_REQUEST),
}).superRefine((data, ctx) => {
    const seen = new Set<string>()
    for (const id of data.bundleIds) {
        if (seen.has(id)) {
            ctx.addIssue({
                code: 'custom',
                path: ['bundleIds'],
                message: 'Duplicate bundleIds are not allowed',
            })
            break
        }
        seen.add(id)
    }
})

export type StockInDto = z.infer<typeof StockInSchema>

// ============================================
// STOCK OUT BODY
// ============================================
export const StockOutSchema = z.object({
    orderId: z.coerce.number().int().positive(),
    bundleIds: z.array(uuidField).min(1).max(STOCK_MOVEMENT.MAX_BUNDLE_IDS_PER_REQUEST),
}).superRefine((data, ctx) => {
    const seen = new Set<string>()
    for (const id of data.bundleIds) {
        if (seen.has(id)) {
            ctx.addIssue({
                code: 'custom',
                path: ['bundleIds'],
                message: 'Duplicate bundleIds are not allowed',
            })
            break
        }
        seen.add(id)
    }
})

export type StockOutDto = z.infer<typeof StockOutSchema>

// ============================================
// STOCK OUT MANUAL BODY
// ============================================
export const StockOutManualSchema = z.object({
    bundleIds: z.array(uuidField).min(1).max(STOCK_MOVEMENT.MAX_BUNDLE_IDS_PER_REQUEST),
}).superRefine((data, ctx) => {
    const seen = new Set<string>()
    for (const id of data.bundleIds) {
        if (seen.has(id)) {
            ctx.addIssue({
                code: 'custom',
                path: ['bundleIds'],
                message: 'Duplicate bundleIds are not allowed',
            })
            break
        }
        seen.add(id)
    }
})

export type StockOutManualDto = z.infer<typeof StockOutManualSchema>
