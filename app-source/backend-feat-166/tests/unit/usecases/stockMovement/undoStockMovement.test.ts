import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import config from '../../../../src/config/AllConfig'
import { permissionCheckHelper } from '../../../../src/helpers/PermissionCheckHelper'
import { UndoStockMovementUseCase } from '../../../../src/usecases/stockMovement/UndoStockMovementUseCase'
import { allocateStockMovementCodes } from '../../../../src/usecases/stockMovement/helpers/StockMovementCodeHelper'

vi.mock('../../../../src/usecases/stockMovement/helpers/StockMovementCodeHelper', () => ({ allocateStockMovementCodes: vi.fn() }))
const originalRbac = config.env.RBAC_ENFORCEMENT
const actor = { id: 'trusted-actor', RoleId: 'role' }
const transaction = { LOCK: { UPDATE: 'UPDATE' } }
const movement = {
    id: 1, ItemId: 'item', movementCode: 'MOV-2610-00001', movementType: 'IN', qty: 10,
    refType: 'BATCH', refId: 'batch', refCode: 'BATCH-1', UndoOfStockMovementId: null,
}
const item = { id: 'item', stockPcs: 10, update: vi.fn() }
const db = {
    StockMovement: { findByPk: vi.fn(), findOne: vi.fn(), create: vi.fn() },
    Item: { findByPk: vi.fn() }, StockMovementBundle: { findAll: vi.fn(), bulkCreate: vi.fn() },
    QrBundle: { findAll: vi.fn(), update: vi.fn() }, QrBatch: { findAll: vi.fn() },
    BcIntegrationOutbox: { findAll: vi.fn(), findByPk: vi.fn(), update: vi.fn() }, sequelize: { transaction: vi.fn(), query: vi.fn() },
}
const useCase = new UndoStockMovementUseCase()
const call = (data: unknown = { reasonCode: 'OTHER', note: '  note  ' }) => useCase.execute({ stockMovementId: 1, data, actor })
beforeEach(() => {
    vi.resetAllMocks()
    config.env.RBAC_ENFORCEMENT = true
    vi.stubGlobal('DB_PRIMARY', db)
    vi.spyOn(permissionCheckHelper, 'hasAll').mockResolvedValue(true)
    db.sequelize.transaction.mockImplementation(async (callback) => callback(transaction))
    db.StockMovement.findByPk.mockResolvedValue(movement)
    db.StockMovement.findOne.mockResolvedValue(null)
    db.StockMovement.create.mockResolvedValue({ id: 2 })
    db.Item.findByPk.mockResolvedValue(item)
    db.StockMovementBundle.findAll.mockResolvedValue([{ BundleId: 'bundle', piecesCount: 10 }])
    db.QrBundle.findAll.mockResolvedValue([{ id: 'bundle', QrBatchId: 'batch', piecesCount: 10, status: 'IN_STOCK' }])
    db.QrBundle.update.mockResolvedValue([1])
    db.QrBatch.findAll.mockResolvedValue([{ id: 'batch', ItemId: 'item' }])
    db.BcIntegrationOutbox.findAll.mockResolvedValue([])
    db.sequelize.query.mockResolvedValue([])
    vi.mocked(allocateStockMovementCodes).mockResolvedValue(['MOV-2610-00002'])
})
afterEach(() => { config.env.RBAC_ENFORCEMENT = originalRbac; vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('Undo submission current validation and writes', () => {
    it('uses Item -> movement -> bundles -> outbox -> sequence and writes only compensation metadata', async () => {
        expect(await call()).toMatchObject({ movement: { id: 2, movementType: 'OUT', qtyBefore: 10, qtyAfter: 0 }, undoOf: { id: 1 } })
        const itemOrder = db.Item.findByPk.mock.invocationCallOrder[0]
        const movementOrder = db.StockMovement.findByPk.mock.invocationCallOrder[1]
        expect(itemOrder).toBeLessThan(movementOrder)
        expect(movementOrder).toBeLessThan(db.QrBundle.findAll.mock.invocationCallOrder[0])
        expect(db.BcIntegrationOutbox.findAll.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(allocateStockMovementCodes).mock.invocationCallOrder[0])
        expect(db.StockMovement.create).toHaveBeenCalledWith(expect.objectContaining({
            UndoOfStockMovementId: 1, undoReasonCode: 'OTHER', undoNote: 'note', CreatedByAccountId: 'trusted-actor',
        }), { transaction })
        expect(db.StockMovement.create.mock.calls[0][0].createdAt).toBe(vi.mocked(allocateStockMovementCodes).mock.calls[0][2])
        expect(db.QrBundle.update).toHaveBeenCalledWith({ status: 'QR_GENERATED' }, { where: { id: ['bundle'] }, transaction })
        expect(item.update).toHaveBeenCalledWith({ stockPcs: 0 }, { transaction })
        expect(db.sequelize.query.mock.calls[0][0]).toContain('LIMIT 1')
    })

    it('rejects forbidden permission and client mutation inputs before reading stock', async () => {
        vi.mocked(permissionCheckHelper.hasAll).mockResolvedValue(false)
        await expect(call()).rejects.toMatchObject({ num: 403 })
        vi.mocked(permissionCheckHelper.hasAll).mockResolvedValue(true)
        await expect(call({ reasonCode: 'OTHER', qty: 1 })).rejects.toMatchObject({ num: 422 })
        expect(db.StockMovement.findByPk).not.toHaveBeenCalled()
    })

    it('rechecks already-undone and subsequent BC state under locks before allocating a code', async () => {
        db.StockMovement.findOne.mockResolvedValue({ id: 2 })
        await expect(call()).rejects.toMatchObject({ num: 409, code: 'ALREADY_UNDONE' })
        db.StockMovement.findOne.mockResolvedValue(null)
        db.sequelize.query.mockResolvedValue([{ id: 9 }])
        await expect(call()).rejects.toMatchObject({ num: 400, code: 'SUBSEQUENT_BC_UNDO_BLOCKED' })
        expect(allocateStockMovementCodes).not.toHaveBeenCalled()
        expect(db.StockMovement.create).not.toHaveBeenCalled()
    })

    it('maps only the undo-link uniqueness conflict, not movement-code collisions', async () => {
        db.StockMovement.create.mockRejectedValue({ name: 'SequelizeUniqueConstraintError', fields: { UndoOfStockMovementId: 1 } })
        await expect(call()).rejects.toMatchObject({ num: 409, code: 'ALREADY_UNDONE' })
        const error = { name: 'SequelizeUniqueConstraintError', fields: { movementCode: 'MOV-2610-00002' } }
        db.StockMovement.create.mockRejectedValue(error)
        await expect(call()).rejects.toEqual(error)
    })

    it.each([
        { stock: 9, qty: 10, movementType: 'IN', expected: 'INSUFFICIENT_STOCK' },
        { stock: 4294967295, qty: 10, movementType: 'OUT', expected: 'STOCK_LIMIT_EXCEEDED' },
        { stock: NaN, qty: 10, movementType: 'IN', expected: 'BUNDLE_DATA_MISMATCH' },
        { stock: 10, qty: 0, movementType: 'IN', expected: 'BUNDLE_DATA_MISMATCH' },
    ])('rejects $expected before bundle locks, BC reads or writes', async ({ stock, qty, movementType, expected }) => {
        db.StockMovement.findByPk.mockResolvedValue({ ...movement, qty, movementType })
        db.Item.findByPk.mockResolvedValue({ ...item, stockPcs: stock })
        await expect(call()).rejects.toMatchObject({ num: 400, code: expected })
        expect(db.StockMovementBundle.findAll).not.toHaveBeenCalled()
        expect(db.QrBundle.findAll).not.toHaveBeenCalled()
        expect(db.QrBatch.findAll).not.toHaveBeenCalled()
        expect(db.BcIntegrationOutbox.findAll).not.toHaveBeenCalled()
        expect(db.sequelize.query).not.toHaveBeenCalled()
        expect(allocateStockMovementCodes).not.toHaveBeenCalled()
        expect(db.StockMovement.create).not.toHaveBeenCalled()
        expect(item.update).not.toHaveBeenCalled()
    })

    it('keeps the already-undone blocker ahead of insufficient stock', async () => {
        db.Item.findByPk.mockResolvedValue({ ...item, stockPcs: 0 })
        db.StockMovement.findOne.mockResolvedValue({ id: 2 })
        await expect(call()).rejects.toMatchObject({ num: 409, code: 'ALREADY_UNDONE' })
        expect(db.StockMovementBundle.findAll).not.toHaveBeenCalled()
    })

    it('locks target outbox primary keys and rejects payload evidence without selecting JSON', async () => {
        db.BcIntegrationOutbox.findAll.mockResolvedValueOnce([{ id: 9 }]).mockResolvedValueOnce([{
            id: 9, status: 'PENDING', attemptCount: 0, responsePayload: 1,
            bcDocumentNo: null, bcEntryNo: null, processedAt: null,
            lastErrorCode: null, lastErrorMessage: null, nextRetryAt: null,
        }])
        await expect(call()).rejects.toMatchObject({ num: 400, code: 'BC_UNDO_BLOCKED' })
        const options = db.BcIntegrationOutbox.findAll.mock.calls[1][0]
        expect(options).toMatchObject({ where: { id: [9] }, transaction, lock: transaction.LOCK.UPDATE })
        expect(options.attributes).not.toContain('responsePayload')
        expect(options.attributes).toContainEqual([
            expect.objectContaining({ val: 'IF(responsePayload IS NULL, NULL, 1)' }), 'responsePayload',
        ])
        expect(allocateStockMovementCodes).not.toHaveBeenCalled()
        expect(db.StockMovement.create).not.toHaveBeenCalled()
        expect(db.BcIntegrationOutbox.update).not.toHaveBeenCalled()
    })

    it('propagates write failures and does not report a committed response', async () => {
        db.StockMovementBundle.bulkCreate.mockRejectedValue(new Error('detail insert failed'))
        await expect(call()).rejects.toThrow('detail insert failed')
        expect(item.update).not.toHaveBeenCalled()
    })
})
