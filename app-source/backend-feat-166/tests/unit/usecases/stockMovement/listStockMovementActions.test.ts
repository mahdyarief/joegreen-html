import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Op } from 'sequelize'
import config from '../../../../src/config/AllConfig'
import { permissionCheckHelper } from '../../../../src/helpers/PermissionCheckHelper'
import { ListStockMovementsUseCase } from '../../../../src/usecases/stockMovement/ListStockMovementsUseCase'

const originalRbac = config.env.RBAC_ENFORCEMENT
const actor = { id: 'trusted-user', RoleId: 'role' }
const db = {
    StockMovement: { findAll: vi.fn(), count: vi.fn() }, Account: {},
    Item: { findAll: vi.fn() }, BcIntegrationOutbox: { findAll: vi.fn() },
    sequelize: { escape: (value: string) => `'${value.replace(/'/g, "''")}'` },
}
const row = (id: number, overrides: Record<string, unknown> = {}) => {
    const values = {
        id, ItemId: 'item', movementCode: `MOV-2610-${String(id).padStart(5, '0')}`, movementType: 'IN',
        qty: 5, qtyBefore: 0, qtyAfter: 5, refType: 'BATCH', refId: 'batch', refCode: 'BATCH-1',
        UndoOfStockMovementId: null, undoReasonCode: null, undoNote: null, CreatedByAccount: null, ...overrides,
    }
    return { ...values, get: () => values }
}
const useCase = new ListStockMovementsUseCase()
beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('DB_PRIMARY', db)
    config.env.RBAC_ENFORCEMENT = true
    vi.spyOn(permissionCheckHelper, 'hasAll').mockResolvedValue(true)
    db.StockMovement.findAll.mockResolvedValueOnce([row(1)]).mockResolvedValueOnce([])
    db.StockMovement.count.mockResolvedValue(1)
    db.Item.findAll.mockResolvedValue([{ id: 'item', stockPcs: 20 }])
    db.BcIntegrationOutbox.findAll.mockResolvedValue([])
})
afterEach(() => { config.env.RBAC_ENFORCEMENT = originalRbac; vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('Page-bulk history undo enrichment', () => {
    it.each([1, 100])('uses the same bounded query count for %s records', async (size) => {
        db.StockMovement.findAll.mockReset().mockResolvedValueOnce(Array.from({ length: size }, (_, index) => row(index + 1))).mockResolvedValueOnce([])
        db.StockMovement.count.mockResolvedValue(size)
        const result = await useCase.execute({ pageSize: 100 }, actor)
        expect(result.records).toHaveLength(size)
        expect(db.StockMovement.findAll).toHaveBeenCalledTimes(2)
        expect(db.StockMovement.count).toHaveBeenCalledTimes(1)
        expect(db.Item.findAll).toHaveBeenCalledTimes(1)
        expect(db.BcIntegrationOutbox.findAll).toHaveBeenCalledTimes(1)
        expect(permissionCheckHelper.hasAll).toHaveBeenCalledTimes(1)
        expect(db.StockMovement.findAll.mock.calls[0][0].order).toEqual([['createdAt', 'DESC'], ['id', 'DESC']])
        expect(result.records.every((record) => record.actions.undo.canPreview)).toBe(true)
    })

    it('maps original/compensation relations and does not mutate or leak raw associations', async () => {
        const compensation = row(2, { movementType: 'OUT', UndoOfStockMovementId: 1, undoReasonCode: 'OTHER', undoNote: 'note' })
        db.StockMovement.findAll.mockReset().mockResolvedValueOnce([row(1), compensation])
            .mockResolvedValueOnce([row(1), row(2, { UndoOfStockMovementId: 1 })])
        const result = await useCase.execute({}, actor)
        expect(result.records[0].undoneBy).toEqual({ id: 2, movementCode: 'MOV-2610-00002' })
        expect(result.records[0].actions.undo.blockedReasonCode).toBe('ALREADY_UNDONE')
        expect(result.records[1].undoOf).toEqual({ id: 1, movementCode: 'MOV-2610-00001' })
        expect(result.records[1].actions.undo.blockedReasonCode).toBe('UNSUPPORTED_MOVEMENT')
        expect(result.records[1]).not.toHaveProperty('UndoOfStockMovementId')
        expect(compensation.get().UndoOfStockMovementId).toBe(1)
        expect(db.Item.findAll).not.toHaveBeenCalled()
    })

    it('ignores caller query permission claims and uses current stock for preliminary eligibility', async () => {
        const noActor = await useCase.execute({ permissions: ['inventory.stock_movement.undo'] })
        expect(noActor.records[0].actions.undo.blockedReasonCode).toBe('UNDO_PERMISSION_REQUIRED')
        expect(db.Item.findAll).not.toHaveBeenCalled()
        db.StockMovement.findAll.mockReset().mockResolvedValueOnce([row(1, { qtyAfter: 100 })]).mockResolvedValueOnce([])
        db.Item.findAll.mockResolvedValue([{ id: 'item', stockPcs: 4 }])
        expect((await useCase.execute({}, actor)).records[0].actions.undo.blockedReasonCode).toBe('INSUFFICIENT_STOCK')
    })

    it('preserves BC history but skips stock loading when undo permission is denied', async () => {
        vi.mocked(permissionCheckHelper.hasAll).mockResolvedValue(false)
        db.BcIntegrationOutbox.findAll.mockResolvedValue([{
            id: 10, sourceId: '1', status: 'SUCCESS', attemptCount: 1,
        }])
        const result = await useCase.execute({}, actor)
        expect(result.records[0].actions.undo.blockedReasonCode).toBe('UNDO_PERMISSION_REQUIRED')
        expect(result.records[0].bcProductionEntryOutbox).toMatchObject({ id: 10, status: 'SUCCESS' })
        expect(db.StockMovement.findAll).toHaveBeenCalledTimes(2)
        expect(db.BcIntegrationOutbox.findAll).toHaveBeenCalledTimes(1)
        expect(db.Item.findAll).not.toHaveBeenCalled()
    })

    it('loads only distinct candidate Items on a mixed history page', async () => {
        db.StockMovement.findAll.mockReset().mockResolvedValueOnce([
            row(1, { ItemId: 'candidate' }), row(2, { ItemId: 'candidate' }),
            row(3, { ItemId: 'adjustment', refType: 'REPACKING' }),
            row(4, { ItemId: 'uncoded', movementCode: null }),
            row(5, { ItemId: 'undone' }),
            row(6, { ItemId: 'compensation', UndoOfStockMovementId: 5 }),
        ]).mockResolvedValueOnce([row(5), row(6, { UndoOfStockMovementId: 5 })])
        db.Item.findAll.mockResolvedValue([{ id: 'candidate', stockPcs: 20 }])
        const result = await useCase.execute({}, actor)
        expect(db.Item.findAll).toHaveBeenCalledExactlyOnceWith({
            where: { id: ['candidate'] }, attributes: ['id', 'stockPcs'],
        })
        expect(result.records.map((record) => record.actions.undo.blockedReasonCode)).toEqual([
            null, null, 'UNSUPPORTED_MOVEMENT', 'MOVEMENT_CODE_MISSING', 'ALREADY_UNDONE', 'UNSUPPORTED_MOVEMENT',
        ])
    })

    it.each([
        { stock: undefined, qty: 5, movementType: 'IN', expected: 'BUNDLE_DATA_MISMATCH' },
        { stock: NaN, qty: 5, movementType: 'IN', expected: 'BUNDLE_DATA_MISMATCH' },
        { stock: -1, qty: 5, movementType: 'IN', expected: 'BUNDLE_DATA_MISMATCH' },
        { stock: 4294967296, qty: 5, movementType: 'IN', expected: 'BUNDLE_DATA_MISMATCH' },
        { stock: 20, qty: 0, movementType: 'IN', expected: 'BUNDLE_DATA_MISMATCH' },
        { stock: 4, qty: 5, movementType: 'IN', expected: 'INSUFFICIENT_STOCK' },
        { stock: 4294967295, qty: 5, movementType: 'OUT', expected: 'STOCK_LIMIT_EXCEEDED' },
        { stock: 20, qty: 5, movementType: 'IN', expected: 'BC_UNDO_BLOCKED' },
    ])('preserves stock-validation precedence before BC blockers: $expected ($stock/$qty/$movementType)', async ({ stock, qty, movementType, expected }) => {
        db.StockMovement.findAll.mockReset().mockResolvedValueOnce([row(1, { qty, movementType })]).mockResolvedValueOnce([])
        db.Item.findAll.mockResolvedValue(stock === undefined ? [] : [{ id: 'item', stockPcs: stock }])
        db.BcIntegrationOutbox.findAll.mockResolvedValue([{
            id: 10, sourceId: '1', status: 'SUCCESS', attemptCount: 1,
        }])
        const result = await useCase.execute({}, actor)
        expect(result.records[0].actions.undo.blockedReasonCode).toBe(expected)
    })

    it('uses literal movement-code prefix only, preserving reference contains for other input', async () => {
        await useCase.execute({ search: 'mov-2610-%_!' }, actor)
        const codeSql = db.StockMovement.findAll.mock.calls[0][0].where[Op.and].val
        expect(codeSql).toContain('`movementCode` LIKE \'MOV-2610-!%!_!!%\' ESCAPE \'!\'')
        expect(codeSql).not.toContain('refCode')
        db.StockMovement.findAll.mockReset().mockResolvedValueOnce([])
        await useCase.execute({ search: 'BATCH-1' }, actor)
        expect(db.StockMovement.findAll.mock.calls[0][0].where[Op.and].val).toContain('`refCode` LIKE \'%BATCH-1%\'')
    })

    it('short-circuits enrichment for an empty page', async () => {
        db.StockMovement.findAll.mockReset().mockResolvedValueOnce([])
        expect((await useCase.execute({}, actor)).records).toEqual([])
        expect(db.Item.findAll).not.toHaveBeenCalled()
        expect(db.BcIntegrationOutbox.findAll).not.toHaveBeenCalled()
        expect(db.StockMovement.findAll).toHaveBeenCalledTimes(1)
    })
})
