import { describe, expect, it } from 'vitest'
import {
    getUndoMovementBlocker, getUndoStockProjection, getUndoLocalBlocker,
    isNeverAttemptedUndoOutbox, UndoMovement, UndoOutbox,
} from '../../../../src/usecases/stockMovement/helpers/StockMovementUndoEligibilityHelper'

const movement: UndoMovement = {
    id: 1, ItemId: 'item', movementCode: 'MOV-2610-00001', movementType: 'IN', qty: 10,
    refType: 'BATCH', refId: 'batch', UndoOfStockMovementId: null,
}
const valid = () => ({
    movement: { ...movement }, stockPcs: 10,
    details: [{ BundleId: 'b1', piecesCount: 5 }, { BundleId: 'b2', piecesCount: 5 }],
    bundles: [
        { id: 'b1', QrBatchId: 'batch', piecesCount: 5, status: 'IN_STOCK' },
        { id: 'b2', QrBatchId: 'batch', piecesCount: 5, status: 'IN_STOCK' },
    ], batches: [{ id: 'batch', ItemId: 'item' }],
})
const safe: UndoOutbox = {
    status: 'PENDING', attemptCount: 0, responsePayload: null, bcDocumentNo: null, bcEntryNo: null,
    processedAt: null, lastErrorCode: null, lastErrorMessage: null, nextRetryAt: null,
}

describe('Whole-movement eligibility', () => {
    it('uses current stock, not historical stock, with inverse IN/OUT projections', () => {
        expect(getUndoStockProjection(movement, 7)).toEqual({ movementType: 'OUT', qty: 10, qtyBefore: 7, qtyAfter: -3 })
        expect(getUndoStockProjection({ ...movement, movementType: 'OUT' }, 7)).toEqual({ movementType: 'IN', qty: 10, qtyBefore: 7, qtyAfter: 17 })
        expect(getUndoLocalBlocker(valid())).toBeNull()
        const out = valid()
        out.movement.movementType = 'OUT'
        out.bundles.forEach((bundle) => { bundle.status = 'STOCK_OUT' })
        expect(getUndoLocalBlocker(out)).toBeNull()
    })

    it('blocks unsupported references, compensations, duplicates and uncoded legacy targets', () => {
        for (const refType of ['ORDER_ITEM', 'MANUAL', 'REPACKING'] as const) {
            expect(getUndoMovementBlocker({ ...movement, refType }, false)).toBe('UNSUPPORTED_MOVEMENT')
        }
        expect(getUndoMovementBlocker({ ...movement, UndoOfStockMovementId: 2 }, false)).toBe('UNSUPPORTED_MOVEMENT')
        expect(getUndoMovementBlocker(movement, true)).toBe('ALREADY_UNDONE')
        expect(getUndoMovementBlocker({ ...movement, movementCode: null }, false)).toBe('MOVEMENT_CODE_MISSING')
    })

    it('blocks negative/overflow stock and invalid quantities', () => {
        expect(getUndoLocalBlocker({ ...valid(), stockPcs: 9 })).toBe('INSUFFICIENT_STOCK')
        const out = valid()
        out.movement.movementType = 'OUT'
        out.stockPcs = 4294967295
        expect(getUndoLocalBlocker(out)).toBe('STOCK_LIMIT_EXCEEDED')
        expect(getUndoLocalBlocker({ ...valid(), stockPcs: NaN })).toBe('BUNDLE_DATA_MISMATCH')
        expect(getUndoLocalBlocker({ ...valid(), movement: { ...movement, qty: 0 } })).toBe('BUNDLE_DATA_MISMATCH')
    })

    it.each(['missing-details', 'duplicate-details', 'missing-bundle', 'changed-pieces', 'wrong-batch', 'wrong-item', 'sum-mismatch'])('blocks inconsistent data: %s', (scenario) => {
        const input = valid()
        if (scenario === 'missing-details') input.details = []
        if (scenario === 'duplicate-details') input.details[1].BundleId = 'b1'
        if (scenario === 'missing-bundle') input.bundles.pop()
        if (scenario === 'changed-pieces') input.bundles[0].piecesCount = 4
        if (scenario === 'wrong-batch') input.bundles[0].QrBatchId = 'another-batch'
        if (scenario === 'wrong-item') input.batches[0].ItemId = 'other-item'
        if (scenario === 'sum-mismatch') input.movement.qty = 9
        expect(getUndoLocalBlocker(input)).toBe('BUNDLE_DATA_MISMATCH')
    })

    it('allows current IN_STOCK after IN/OUT/IN, but blocks a bundle still STOCK_OUT', () => {
        const input = valid()
        expect(getUndoLocalBlocker(input)).toBeNull()
        input.bundles[0].status = 'STOCK_OUT'
        expect(getUndoLocalBlocker(input)).toBe('BUNDLE_STATUS_MISMATCH')
    })
})

describe('Conservative Production Entry whitelist', () => {
    it.each(['PENDING', 'PROCESSING', 'SUCCESS', 'FAILED', 'RETRY_SCHEDULED', 'CANCELLED'])('checks status %s separately for target and subsequent movement', (status) => {
        expect(isNeverAttemptedUndoOutbox({ ...safe, status }, true)).toBe(status === 'PENDING' || status === 'CANCELLED')
        expect(isNeverAttemptedUndoOutbox({ ...safe, status }, false)).toBe(status === 'CANCELLED')
    })

    it.each(['responsePayload', 'bcDocumentNo', 'bcEntryNo', 'processedAt', 'lastErrorCode', 'lastErrorMessage', 'nextRetryAt'])('rejects contradictory %s even on a cancelled zero-attempt row', (field) => {
        expect(isNeverAttemptedUndoOutbox({ ...safe, status: 'CANCELLED', [field]: 'evidence' }, true)).toBe(false)
    })
    it('blocks attempted rows and does not inspect preallocated request payload Entry No', () => {
        expect(isNeverAttemptedUndoOutbox({ ...safe, attemptCount: 1 }, true)).toBe(false)
        expect(isNeverAttemptedUndoOutbox({ ...safe, ...{ requestPayload: { entryNo: 123 } } }, true)).toBe(true)
    })
})
