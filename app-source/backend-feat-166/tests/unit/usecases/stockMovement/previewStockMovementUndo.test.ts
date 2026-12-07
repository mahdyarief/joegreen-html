import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import config from '../../../../src/config/AllConfig'
import { permissionCheckHelper } from '../../../../src/helpers/PermissionCheckHelper'
import { PreviewStockMovementUndoUseCase } from '../../../../src/usecases/stockMovement/PreviewStockMovementUndoUseCase'

const actor = { id: 'trusted-user', RoleId: 'role' }
const useCase = new PreviewStockMovementUndoUseCase()
const originalRbac = config.env.RBAC_ENFORCEMENT
const movement = {
    id: 1, ItemId: 'item', movementCode: 'MOV-2610-00001', movementType: 'IN', qty: 10,
    refType: 'BATCH', refId: 'batch', refCode: 'BATCH-26100001', UndoOfStockMovementId: null,
    CreatedByAccountId: 'creator', createdAt: new Date('2026-10-13T00:00:00Z'),
    Item: { id: 'item', stockPcs: 15 },
    CreatedByAccount: { id: 'creator', fullName: 'Warehouse Staff' },
    UndoneBy: null,
}
const models = {
    StockMovement: { findByPk: vi.fn(), findOne: vi.fn() },
    Item: { findByPk: vi.fn() }, Account: { findByPk: vi.fn() },
    StockMovementBundle: { findAll: vi.fn() }, QrBundle: { findAll: vi.fn() }, QrBatch: { findAll: vi.fn() },
    BcIntegrationOutbox: { findAll: vi.fn() }, sequelize: { query: vi.fn(), transaction: vi.fn() },
}
const safe = {
    status: 'PENDING', attemptCount: 0, responsePayload: null, bcDocumentNo: null, bcEntryNo: null,
    processedAt: null, lastErrorCode: null, lastErrorMessage: null, nextRetryAt: null,
}

beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('DB_PRIMARY', models)
    config.env.RBAC_ENFORCEMENT = true
    vi.spyOn(permissionCheckHelper, 'hasAll').mockResolvedValue(true)
    models.StockMovement.findByPk.mockResolvedValue({ ...movement })
    models.StockMovementBundle.findAll.mockResolvedValue([{ BundleId: 'b1', piecesCount: 10 }])
    models.QrBundle.findAll.mockResolvedValue([{ id: 'b1', QrBatchId: 'batch', piecesCount: 10, status: 'IN_STOCK' }])
    models.QrBatch.findAll.mockResolvedValue([{ id: 'batch', ItemId: 'item' }])
    models.BcIntegrationOutbox.findAll.mockResolvedValue([])
    models.sequelize.query.mockResolvedValue([])
})
afterEach(() => { config.env.RBAC_ENFORCEMENT = originalRbac; vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('Read-only undo preview', () => {
    it('returns observed original metadata, inverse projection, and nested eligibility', async () => {
        const result = await useCase.execute({ stockMovementId: '1', actor })
        expect(result.movement).toMatchObject({ id: 1, movementCode: 'MOV-2610-00001', CreatedByAccount: { id: 'creator', fullName: 'Warehouse Staff' } })
        expect(result.undo).toEqual({ movementType: 'OUT', qty: 10, qtyBefore: 15, qtyAfter: 5 })
        expect(result.eligibility).toEqual({ canUndo: true, blockedReasonCode: null, blockedReasonMessage: null })
        expect(permissionCheckHelper.hasAll).toHaveBeenCalledTimes(1)
        expect(models.sequelize.transaction).not.toHaveBeenCalled()
        expect(models.StockMovement.findByPk).toHaveBeenCalledExactlyOnceWith(1, expect.objectContaining({
            include: [
                { model: models.Item, as: 'Item', attributes: ['id', 'stockPcs'], required: false },
                { model: models.Account, as: 'CreatedByAccount', attributes: ['id', 'fullName'], required: false },
                { model: models.StockMovement, as: 'UndoneBy', attributes: ['id'], required: false },
            ],
        }))
        expect(models.Item.findByPk).not.toHaveBeenCalled()
        expect(models.Account.findByPk).not.toHaveBeenCalled()
        expect(models.StockMovement.findOne).not.toHaveBeenCalled()
        for (const model of [models.StockMovementBundle, models.QrBundle, models.QrBatch, models.BcIntegrationOutbox]) {
            expect(model.findAll).toHaveBeenCalledTimes(1)
        }
        expect(models.sequelize.query).toHaveBeenCalledTimes(1)
        const [sql, options] = models.sequelize.query.mock.calls[0]
        expect(sql).toContain('AND EXISTS')
        expect(sql).toContain('LIMIT 1')
        expect(sql).not.toMatch(/\b(?:UPDATE|INSERT|DELETE)\b/)
        expect(options.replacements).toMatchObject({ bundleIds: ['b1'], movementId: 1 })
        expect(options.transaction).toBeUndefined()
    })

    it('returns a signed negative projection as blocked data, not an HTTP business error', async () => {
        models.StockMovement.findByPk.mockResolvedValue({ ...movement, Item: { id: 'item', stockPcs: 5 } })
        const result = await useCase.execute({ stockMovementId: 1, actor })
        expect(result.undo.qtyAfter).toBe(-5)
        expect(result.eligibility).toMatchObject({ canUndo: false, blockedReasonCode: 'INSUFFICIENT_STOCK', blockedReasonMessage: expect.any(String) })
        expect(models.BcIntegrationOutbox.findAll).not.toHaveBeenCalled()
        expect(models.StockMovementBundle.findAll).not.toHaveBeenCalled()
        expect(models.QrBundle.findAll).not.toHaveBeenCalled()
        expect(models.QrBatch.findAll).not.toHaveBeenCalled()
    })

    it('returns unsupported/undone/uncoded blockers before loading bundle histories', async () => {
        models.StockMovement.findByPk.mockResolvedValue({ ...movement, refType: 'REPACKING' })
        expect((await useCase.execute({ stockMovementId: 1, actor })).eligibility.blockedReasonCode).toBe('UNSUPPORTED_MOVEMENT')
        models.StockMovement.findByPk.mockResolvedValue({ ...movement, UndoneBy: { id: 2 } })
        expect((await useCase.execute({ stockMovementId: 1, actor })).eligibility.blockedReasonCode).toBe('ALREADY_UNDONE')
        models.StockMovement.findByPk.mockResolvedValue({ ...movement, movementCode: null })
        expect((await useCase.execute({ stockMovementId: 1, actor })).eligibility.blockedReasonCode).toBe('MOVEMENT_CODE_MISSING')
        expect(models.StockMovementBundle.findAll).not.toHaveBeenCalled()
    })

    it.each([
        { qty: 0, stock: 15, movementType: 'IN', expected: 'BUNDLE_DATA_MISMATCH' },
        { qty: 10, stock: NaN, movementType: 'IN', expected: 'BUNDLE_DATA_MISMATCH' },
        { qty: 10, stock: -1, movementType: 'IN', expected: 'BUNDLE_DATA_MISMATCH' },
        { qty: 10, stock: 4294967295, movementType: 'OUT', expected: 'STOCK_LIMIT_EXCEEDED' },
    ])('short-circuits $expected before loading bundles', async ({ qty, stock, movementType, expected }) => {
        models.StockMovement.findByPk.mockResolvedValue({ ...movement, qty, movementType, Item: { id: 'item', stockPcs: stock } })
        const result = await useCase.execute({ stockMovementId: 1, actor })
        expect(result.eligibility.blockedReasonCode).toBe(expected)
        expect(models.StockMovementBundle.findAll).not.toHaveBeenCalled()
        expect(models.QrBundle.findAll).not.toHaveBeenCalled()
        expect(models.QrBatch.findAll).not.toHaveBeenCalled()
        expect(models.BcIntegrationOutbox.findAll).not.toHaveBeenCalled()
        expect(models.sequelize.query).not.toHaveBeenCalled()
    })

    it('keeps ledger blockers ahead of stock validation and supports a missing legacy creator', async () => {
        models.StockMovement.findByPk.mockResolvedValue({
            ...movement, UndoneBy: { id: 2 }, Item: { id: 'item', stockPcs: 0 }, CreatedByAccount: null,
        })
        const result = await useCase.execute({ stockMovementId: 1, actor })
        expect(result.eligibility.blockedReasonCode).toBe('ALREADY_UNDONE')
        expect(result.movement.CreatedByAccount).toBeNull()
        expect(result.undo.qtyAfter).toBe(-10)
    })

    it('uses only a payload-presence indicator while still blocking BC evidence', async () => {
        models.BcIntegrationOutbox.findAll.mockResolvedValue([{ ...safe, responsePayload: 1 }])
        const result = await useCase.execute({ stockMovementId: 1, actor })
        const attributes = models.BcIntegrationOutbox.findAll.mock.calls[0][0].attributes
        expect(attributes).not.toContain('responsePayload')
        expect(attributes).toContainEqual([expect.objectContaining({ val: 'IF(responsePayload IS NULL, NULL, 1)' }), 'responsePayload'])
        expect(result.eligibility.blockedReasonCode).toBe('BC_UNDO_BLOCKED')
        expect(result).not.toHaveProperty('outboxes')
        expect(models.sequelize.query).not.toHaveBeenCalled()
    })

    it('distinguishes target BC and subsequent BC blockers without leaking payloads', async () => {
        models.BcIntegrationOutbox.findAll.mockResolvedValue([{ ...safe, status: 'FAILED' }])
        const blocked = await useCase.execute({ stockMovementId: 1, actor })
        expect(blocked.eligibility.blockedReasonCode).toBe('BC_UNDO_BLOCKED')
        expect(models.sequelize.query).not.toHaveBeenCalled()
        models.BcIntegrationOutbox.findAll.mockResolvedValue([safe])
        models.sequelize.query.mockResolvedValue([{ id: 2 }])
        expect((await useCase.execute({ stockMovementId: 1, actor })).eligibility.blockedReasonCode).toBe('SUBSEQUENT_BC_UNDO_BLOCKED')
        expect(blocked).not.toHaveProperty('outboxes')
    })

    it('retains permission, validation and not-found errors', async () => {
        vi.mocked(permissionCheckHelper.hasAll).mockResolvedValue(false)
        await expect(useCase.execute({ stockMovementId: 1, actor })).rejects.toMatchObject({ num: 403 })
        expect(models.StockMovement.findByPk).not.toHaveBeenCalled()
        vi.mocked(permissionCheckHelper.hasAll).mockResolvedValue(true)
        await expect(useCase.execute({ stockMovementId: 0, actor })).rejects.toMatchObject({ num: 422 })
        models.StockMovement.findByPk.mockResolvedValue(null)
        await expect(useCase.execute({ stockMovementId: 1, actor })).rejects.toMatchObject({ num: 404 })
        models.StockMovement.findByPk.mockResolvedValue({ ...movement, Item: null })
        await expect(useCase.execute({ stockMovementId: 1, actor })).rejects.toMatchObject({ num: 404 })
    })
})
