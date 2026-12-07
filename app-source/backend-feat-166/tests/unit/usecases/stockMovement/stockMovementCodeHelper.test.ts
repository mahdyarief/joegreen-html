import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Transaction } from 'sequelize'
import { nextSequenceRange } from '../../../../src/helpers/SequenceHelper'
import { allocateStockMovementCodes } from '../../../../src/usecases/stockMovement/helpers/StockMovementCodeHelper'
import config from '../../../../src/config/AllConfig'

vi.mock('../../../../src/helpers/SequenceHelper', async (original) => ({
    ...await original<typeof import('../../../../src/helpers/SequenceHelper')>(),
    nextSequenceRange: vi.fn(),
}))

describe('Monthly movement code allocation', () => {
    const transaction = {} as Transaction
    beforeEach(() => vi.clearAllMocks())

    it('reserves one range and uses the configured business month at the UTC boundary', async () => {
        vi.mocked(nextSequenceRange).mockResolvedValue([1, 2])
        const result = await allocateStockMovementCodes(2, transaction, new Date('2026-09-30T16:00:00Z'))
        expect(nextSequenceRange).toHaveBeenCalledWith('stock_movement_code', '2026-10', 2, transaction)
        expect(result).toEqual(['MOV-2610-00001', 'MOV-2610-00002'])
        expect(nextSequenceRange).toHaveBeenCalledTimes(1)
    })

    it('keeps historical month identity and padding grows past 99999', async () => {
        vi.mocked(nextSequenceRange).mockResolvedValue([99999, 100000])
        expect(await allocateStockMovementCodes(2, transaction, new Date('2025-12-31T15:59:59Z')))
            .toEqual(['MOV-2512-99999', 'MOV-2512-100000'])
        expect(nextSequenceRange).toHaveBeenCalledWith('stock_movement_code', '2025-12', 2, transaction)
    })

    it('does not touch the sequence for empty or invalid ranges', async () => {
        expect(await allocateStockMovementCodes(0, transaction)).toEqual([])
        for (const count of [-1, 1.5, NaN]) {
            await expect(allocateStockMovementCodes(count, transaction)).rejects.toThrow('Invalid')
        }
        expect(nextSequenceRange).not.toHaveBeenCalled()
    })

    it('rejects an unsafe or incomplete sequence result before producing a code', async () => {
        vi.mocked(nextSequenceRange).mockResolvedValue([Number.MAX_SAFE_INTEGER + 1])
        await expect(allocateStockMovementCodes(1, transaction)).rejects.toThrow('Invalid stock movement sequence range')
        vi.mocked(nextSequenceRange).mockResolvedValue([])
        await expect(allocateStockMovementCodes(1, transaction)).rejects.toThrow('Invalid stock movement sequence range')
    })

    it('follows APP_TZ when the same UTC instant belongs to a different business month', async () => {
        const original = config.env.APP_TZ
        config.env.APP_TZ = 'Asia/Jakarta'
        try {
            vi.mocked(nextSequenceRange).mockResolvedValue([1])
            expect(await allocateStockMovementCodes(1, transaction, new Date('2026-09-30T16:30:00Z')))
                .toEqual(['MOV-2609-00001'])
            expect(nextSequenceRange).toHaveBeenCalledWith('stock_movement_code', '2026-09', 1, transaction)
        } finally {
            config.env.APP_TZ = original
        }
    })
})
