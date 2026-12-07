import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { lockActiveStockMovementBcSource } from '../../../../src/usecases/stockMovement/helpers/StockMovementBcSourceGuardHelper'

const transaction = { LOCK: { UPDATE: 'UPDATE' } } as any
const db = { Item: { findByPk: vi.fn() }, StockMovement: { findByPk: vi.fn(), findOne: vi.fn() } }
beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('DB_PRIMARY', db)
    db.Item.findByPk.mockResolvedValue({ id: 'item' })
    db.StockMovement.findByPk.mockResolvedValue({ id: 1, ItemId: 'item', UndoOfStockMovementId: null })
    db.StockMovement.findOne.mockResolvedValue(null)
})
afterEach(() => vi.unstubAllGlobals())

describe('BC source lock and resurrection guard', () => {
    it('locks Item before movement and avoids an unnecessary reverse-link gap lock', async () => {
        await lockActiveStockMovementBcSource(1, transaction, 'item')
        expect(db.Item.findByPk.mock.invocationCallOrder[0]).toBeLessThan(db.StockMovement.findByPk.mock.invocationCallOrder[0])
        expect(db.Item.findByPk.mock.calls[0][1]).toMatchObject({ transaction, lock: 'UPDATE' })
        expect(db.StockMovement.findByPk.mock.calls[0][1]).toMatchObject({ transaction, lock: 'UPDATE' })
        expect(db.StockMovement.findOne.mock.calls[0][0].lock).toBeUndefined()
        expect(db.StockMovement.findOne).toHaveBeenCalledTimes(1)
    })

    it('denies an already-undone source after checking its reverse relation', async () => {
        db.StockMovement.findOne.mockResolvedValue({ id: 2 })
        await expect(lockActiveStockMovementBcSource(1, transaction, 'item')).rejects.toMatchObject({ num: 400 })
        expect(db.StockMovement.findOne).toHaveBeenCalledTimes(1)
    })

    it('denies a compensation after Item/movement locks without a reverse-link query', async () => {
        db.StockMovement.findByPk.mockResolvedValue({ id: 1, ItemId: 'item', UndoOfStockMovementId: 2 })
        await expect(lockActiveStockMovementBcSource(1, transaction, 'item')).rejects.toMatchObject({ num: 400 })
        expect(db.Item.findByPk).toHaveBeenCalledTimes(1)
        expect(db.StockMovement.findByPk).toHaveBeenCalledTimes(1)
        expect(db.StockMovement.findOne).not.toHaveBeenCalled()
    })

    it('revalidates caller parent identity and missing movements under lock', async () => {
        db.StockMovement.findByPk.mockResolvedValue({ id: 1, ItemId: 'other-item' })
        await expect(lockActiveStockMovementBcSource(1, transaction, 'item')).rejects.toMatchObject({ num: 400 })
        db.StockMovement.findByPk.mockResolvedValue(null)
        await expect(lockActiveStockMovementBcSource(1, transaction, 'item')).rejects.toMatchObject({ num: 400 })
    })
})
