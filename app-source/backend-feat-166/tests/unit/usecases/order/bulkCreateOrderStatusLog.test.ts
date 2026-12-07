import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bulkCreateOrderStatusLogUseCase } from '../../../../src/usecases/orderStatusLog/BulkCreateOrderStatusLogUseCase'
import { ORDER } from '../../../../src/constants/AppConstants'
import { listOrderStatusLogsUseCase } from '../../../../src/usecases/orderStatusLog/ListOrderStatusLogsUseCase'

const bulkCreate = vi.fn()
const initial = {
    orders: [{ id: 1 }, { id: 2 }], fromStatus: null, toStatus: ORDER.STATUS.ORDER_CREATED,
    actionByAccountId: 'actor', actorRole: 'Admin',
}
beforeEach(() => {
    bulkCreate.mockReset().mockResolvedValue([])
    vi.stubGlobal('DB_PRIMARY', { OrderStatusLog: { bulkCreate } })
})
afterEach(() => vi.unstubAllGlobals())

describe('Combined status-log persistence', () => {
    it.each(['ASC', 'DESC'])('uses ID as timestamp tie-breaker for %s timeline order', async (sortOrder) => {
        const findAll = vi.fn().mockResolvedValue([])
        vi.stubGlobal('DB_PRIMARY', { OrderStatusLog: { findAll, count: vi.fn().mockResolvedValue(0) } })
        await listOrderStatusLogsUseCase.execute({ orderId: 1, query: { sortBy: 'createdAt', sortOrder } })
        expect(findAll).toHaveBeenCalledWith(expect.objectContaining({
            order: [['createdAt', sortOrder], ['id', sortOrder]],
        }))
    })

    it('keeps both audit transitions and notes with one insert', async () => {
        const transaction = {} as any
        await bulkCreateOrderStatusLogUseCase.executeBatch({
            transitions: [initial, { ...initial, fromStatus: ORDER.STATUS.ORDER_CREATED,
                toStatus: ORDER.STATUS.ORDER_SENT, note: 'Auto-approved customer approval for internal-created order' }],
            transaction,
        })
        expect(bulkCreate).toHaveBeenCalledTimes(1)
        const rows = bulkCreate.mock.calls[0][0]
        expect(rows).toHaveLength(4)
        expect(rows.map((row: any) => [row.OrderId, row.fromStatus, row.toStatus])).toEqual([
            [1, null, 'order_created'], [2, null, 'order_created'],
            [1, 'order_created', 'order_sent'], [2, 'order_created', 'order_sent'],
        ])
        expect(rows[2].note).toBe('Auto-approved customer approval for internal-created order')
        expect(rows.every((row: any) => row.eventType === 1 && row.ActionByAccountId === 'actor')).toBe(true)
        expect(bulkCreate.mock.calls[0][1]).toEqual({ transaction })
    })

    it('preserves the existing execute API for single transition callers', async () => {
        await bulkCreateOrderStatusLogUseCase.execute(initial)
        expect(bulkCreate).toHaveBeenCalledTimes(1)
        expect(bulkCreate.mock.calls[0][0]).toHaveLength(2)
    })

    it('validates all rejection notes before any insert', async () => {
        await expect(bulkCreateOrderStatusLogUseCase.executeBatch({
            transitions: [initial, { ...initial, fromStatus: ORDER.STATUS.ORDER_CREATED,
                toStatus: ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER }],
        })).rejects.toMatchObject({ num: 400 })
        expect(bulkCreate).not.toHaveBeenCalled()
    })
})
