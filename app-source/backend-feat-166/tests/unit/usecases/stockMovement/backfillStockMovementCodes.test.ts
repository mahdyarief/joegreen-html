import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ROLE_ID } from '../../../../src/constants/AppConstants'
import { BackfillStockMovementCodesUseCase } from '../../../../src/usecases/stockMovement/BackfillStockMovementCodesUseCase'
import { allocateStockMovementCodes } from '../../../../src/usecases/stockMovement/helpers/StockMovementCodeHelper'

vi.mock('../../../../src/usecases/stockMovement/helpers/StockMovementCodeHelper', () => ({ allocateStockMovementCodes: vi.fn() }))
const actor = { id: 'trusted-account', RoleId: ROLE_ID.ADMIN }
const transaction = { LOCK: { UPDATE: 'UPDATE' } }
const findAll = vi.fn()
const query = vi.fn()
const transact = vi.fn()
const useCase = new BackfillStockMovementCodesUseCase()
const row = (id: number, date: string, movementCode: string | null = null) => ({ id, createdAt: new Date(date), movementCode })

afterEach(() => vi.unstubAllGlobals())

beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('DB_PRIMARY', { StockMovement: { findAll }, sequelize: { transaction: transact, query } })
    transact.mockImplementation(async (callback) => callback(transaction))
    query.mockResolvedValue([undefined, 2])
    vi.mocked(allocateStockMovementCodes).mockImplementation(async (count) => Array.from({ length: count }, (_, index) => `MOV-2610-${String(index + 1).padStart(5, '0')}`))
})

describe('Bounded movement code backfill', () => {
    it('enforces Admin and validates before touching DB', async () => {
        await expect(useCase.execute({ data: {}, actor: { ...actor, RoleId: ROLE_ID.WAREHOUSE } })).rejects.toMatchObject({ num: 403 })
        for (const data of [null, { limit: 501 }, { limit: '100' }, { afterId: 1 }]) {
            await expect(useCase.execute({ data, actor })).rejects.toMatchObject({ num: 422 })
        }
        expect(findAll).not.toHaveBeenCalled()
    })

    it('returns zero only for a genuinely empty candidate selection', async () => {
        findAll.mockResolvedValue([])
        expect(await useCase.execute({ data: undefined, actor })).toEqual({ processedCount: 0 })
        expect(findAll).toHaveBeenCalledWith({ where: { movementCode: null }, attributes: ['id'], order: [['id', 'ASC']], limit: 100 })
        expect(transact).not.toHaveBeenCalled()
        expect(query).not.toHaveBeenCalled()
    })

    it('locks bounded IDs, revalidates nulls, and reserves each historical month once in ascending order', async () => {
        const october = row(1, '2026-09-30T16:00:00Z')
        const september = row(2, '2026-09-30T15:59:59Z')
        findAll.mockResolvedValueOnce([{ id: 1 }, { id: 2 }, { id: 3 }])
            .mockResolvedValueOnce([october, september, row(3, '2026-10-01T00:00:00Z', 'MOV-2610-00100')])
        expect(await useCase.execute({ data: { limit: 500 }, actor })).toEqual({ processedCount: 2 })
        expect(findAll.mock.calls[1][0]).toEqual({ where: { id: [1, 2, 3] }, attributes: ['id', 'movementCode', 'createdAt'], order: [['id', 'ASC']], transaction, lock: 'UPDATE' })
        expect(allocateStockMovementCodes).toHaveBeenNthCalledWith(1, 1, transaction, september.createdAt)
        expect(allocateStockMovementCodes).toHaveBeenNthCalledWith(2, 1, transaction, october.createdAt)
        const [sql, options] = query.mock.calls[0]
        expect(sql).toContain('WHERE id IN (:ids) AND movementCode IS NULL')
        expect(sql).not.toMatch(/updatedAt|stockPcs|qtyBefore|qtyAfter/)
        expect(options.replacements.ids).toEqual([1, 2])
        expect(options.transaction).toBe(transaction)
        expect(query).toHaveBeenCalledTimes(1)
    })

    it('does not return false completion when another caller filled all candidates', async () => {
        findAll.mockResolvedValueOnce([{ id: 1 }]).mockResolvedValueOnce([row(1, '2026-10-01T00:00:00Z', 'MOV-2610-00001')])
        await expect(useCase.execute({ data: {}, actor })).rejects.toMatchObject({ num: 500 })
        expect(allocateStockMovementCodes).not.toHaveBeenCalled()
        expect(query).not.toHaveBeenCalled()
    })

    it('propagates allocation/update failures and refuses mismatched affected-row counts', async () => {
        findAll.mockResolvedValueOnce([{ id: 1 }]).mockResolvedValueOnce([row(1, '2026-10-01T00:00:00Z')])
        query.mockResolvedValue([undefined, 0])
        await expect(useCase.execute({ data: {}, actor })).rejects.toMatchObject({ num: 500 })
        findAll.mockResolvedValueOnce([{ id: 1 }]).mockResolvedValueOnce([row(1, '2026-10-01T00:00:00Z')])
        vi.mocked(allocateStockMovementCodes).mockRejectedValue(new Error('sequence failed'))
        await expect(useCase.execute({ data: {}, actor })).rejects.toThrow('sequence failed')
    })
})
