import { describe, expect, it } from 'vitest'
import { STOCK_MOVEMENT } from '../../../src/constants/AppConstants'
import {
    BackfillStockMovementCodesSchema,
    ListStockMovementsQuerySchema,
    StockMovementIdParamSchema,
    UndoStockMovementSchema,
} from '../../../src/schemas/StockMovementSchema'

describe('Stock movement undo request contract', () => {
    it.each(Object.values(STOCK_MOVEMENT.UNDO_REASON))('accepts reason %s without making note mandatory', (reasonCode) => {
        expect(UndoStockMovementSchema.parse({ reasonCode })).toEqual({ reasonCode, note: null })
    })

    it.each([undefined, null, '', '   '])('normalizes missing/blank note %s to null', (note) => {
        expect(UndoStockMovementSchema.parse({ reasonCode: 'OTHER', note }).note).toBeNull()
    })

    it('trims before enforcing the 255-character note limit', () => {
        expect(UndoStockMovementSchema.parse({ reasonCode: 'OTHER', note: ` ${'x'.repeat(255)} ` }).note).toHaveLength(255)
        expect(UndoStockMovementSchema.safeParse({ reasonCode: 'OTHER', note: 'x'.repeat(256) }).success).toBe(false)
    })

    it.each([{}, { reasonCode: null }, { reasonCode: 'WRONG_ITEM' }, { reasonCode: 'OTHER', note: 1 }])('rejects invalid undo input %j', (body) => {
        expect(UndoStockMovementSchema.safeParse(body).success).toBe(false)
    })

    it.each(['qty', 'bundleIds', 'actor', 'movementCode', 'status', 'qtyBefore', 'qtyAfter'])('rejects caller-controlled %s', (key) => {
        expect(UndoStockMovementSchema.safeParse({ reasonCode: 'OTHER', [key]: 1 }).success).toBe(false)
    })

    it('uses bounded backfill defaults and does not coerce JSON strings', () => {
        expect(BackfillStockMovementCodesSchema.parse({})).toEqual({ limit: 100 })
        expect(BackfillStockMovementCodesSchema.parse({ limit: 500 })).toEqual({ limit: 500 })
        for (const limit of [0, 501, 1.5, '100', null, true]) {
            expect(BackfillStockMovementCodesSchema.safeParse({ limit }).success).toBe(false)
        }
        expect(BackfillStockMovementCodesSchema.safeParse({ afterId: 1 }).success).toBe(false)
        expect(BackfillStockMovementCodesSchema.safeParse(null).success).toBe(false)
    })

    it('keeps numeric path IDs and accepts REPACKING as a list filter', () => {
        expect(StockMovementIdParamSchema.parse({ stockMovementId: '123' }).stockMovementId).toBe(123)
        for (const stockMovementId of ['MOV-2610-00001', '0', '-1', '1.5', '9007199254740992']) {
            expect(StockMovementIdParamSchema.safeParse({ stockMovementId }).success).toBe(false)
        }
        expect(ListStockMovementsQuerySchema.parse({ refType: 'REPACKING' }).refType).toBe('REPACKING')
    })
})
