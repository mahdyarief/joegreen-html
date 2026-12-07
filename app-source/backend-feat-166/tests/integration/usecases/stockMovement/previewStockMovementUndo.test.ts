import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { stockInUseCase, stockOutManualUseCase, previewStockMovementUndoUseCase, undoStockMovementUseCase } from '../../../../src/usecases/stockMovement'
import { createTestInternalAccount, createTestQrBatch, ensureBasePermissions } from '../../../fixtures'
import { cleanTablesAndReseed } from '../../../setup'
import { BC_INTEGRATION_OUTBOX, ROLE_ID } from '../../../../src/constants/AppConstants'

let actor: { id: string; RoleId: string }
async function setupStockIn() {
    const batch = await createTestQrBatch({ bundles: [{ index: 1, qty: 5 }, { index: 2, qty: 5 }] })
    const bundles = await DB_PRIMARY.QrBundle.findAll({ where: { QrBatchId: batch.id }, order: [['id', 'ASC']] })
    const bundleIds = bundles.map((bundle) => bundle.id)
    expect((await stockInUseCase.execute({ data: { bundleIds }, CreatedByAccountId: actor.id })).successCount).toBe(2)
    const movement = await DB_PRIMARY.StockMovement.findOne({ where: { refId: batch.id }, order: [['id', 'ASC']] })
    if (!movement) throw new Error('Missing Stock In fixture')
    return { movement, batch, bundles, bundleIds }
}
async function addOutbox(movementId: number, status: typeof BC_INTEGRATION_OUTBOX.STATUS[keyof typeof BC_INTEGRATION_OUTBOX.STATUS]) {
    return DB_PRIMARY.BcIntegrationOutbox.create({
        flowType: 'PRODUCTION_ENTRY', sourceType: 'STOCK_MOVEMENT', sourceId: String(movementId),
        idempotencyKey: `PRODUCTION_ENTRY:STOCK_MOVEMENT:${movementId}`, requestPayload: { entryNo: 123 },
        status, attemptCount: 0, responsePayload: null, bcDocumentNo: null, bcEntryNo: null,
        processedAt: null, lastErrorCode: null, lastErrorMessage: null, nextRetryAt: null,
    })
}

describe('Undo preview database read-only behavior', () => {
    beforeAll(async () => {
        await ensureBasePermissions()
        const account = await createTestInternalAccount({ RoleId: ROLE_ID.ADMIN })
        actor = { id: account.id, RoleId: ROLE_ID.ADMIN }
    })
    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_bc_integration_runs', 'tb_bc_integration_outbox',
            'tb_stock_movement_bundle', 'tb_stock_movement', 'tb_qr_bundle', 'tb_qr_batch',
            'tb_item', 'tb_product_master', 'tb_sequence'
        )
    })

    it('returns allowed IN and OUT projections without any ledger, stock, bundle, or sequence writes', async () => {
        const fixture = await setupStockIn()
        const before = fixture.movement.get({ plain: true })
        const [sequencesBefore] = await DB_PRIMARY.sequelize.query('SELECT * FROM tb_sequence ORDER BY name, period')
        const result = await previewStockMovementUndoUseCase.execute({ stockMovementId: fixture.movement.id, actor })
        expect(result.movement.CreatedByAccount?.id).toBe(actor.id)
        expect(result.undo).toEqual({ movementType: 'OUT', qty: 10, qtyBefore: 10, qtyAfter: 0 })
        expect(result.eligibility.canUndo).toBe(true)
        expect((await fixture.movement.reload()).get({ plain: true })).toEqual(before)
        expect(await DB_PRIMARY.StockMovement.count()).toBe(1)
        expect(Number((await DB_PRIMARY.Item.findByPk(fixture.batch.ItemId))!.stockPcs)).toBe(10)
        expect((await DB_PRIMARY.QrBundle.findAll()).every((bundle) => bundle.status === 'IN_STOCK')).toBe(true)
        const [sequencesAfter] = await DB_PRIMARY.sequelize.query('SELECT * FROM tb_sequence ORDER BY name, period')
        expect(sequencesAfter).toEqual(sequencesBefore)
        await stockOutManualUseCase.execute({ data: { bundleIds: fixture.bundleIds }, CreatedByAccountId: actor.id })
        const out = await DB_PRIMARY.StockMovement.findOne({ where: { movementType: 'OUT', refId: fixture.batch.id } })
        const preview = await previewStockMovementUndoUseCase.execute({ stockMovementId: out!.id, actor })
        expect(preview.undo).toEqual({ movementType: 'IN', qty: 10, qtyBefore: 0, qtyAfter: 10 })
        expect(preview.eligibility.canUndo).toBe(true)
    })

    it('allows IN/OUT/IN current state but blocks pending subsequent BC work', async () => {
        const fixture = await setupStockIn()
        await stockOutManualUseCase.execute({ data: { bundleIds: [fixture.bundleIds[0]] }, CreatedByAccountId: actor.id })
        expect((await previewStockMovementUndoUseCase.execute({ stockMovementId: fixture.movement.id, actor })).eligibility.canUndo).toBe(false)
        await stockInUseCase.execute({ data: { bundleIds: [fixture.bundleIds[0]] }, CreatedByAccountId: actor.id })
        expect((await previewStockMovementUndoUseCase.execute({ stockMovementId: fixture.movement.id, actor })).eligibility.canUndo).toBe(true)
        const later = await DB_PRIMARY.StockMovement.findOne({ where: { movementType: 'IN', refId: fixture.batch.id }, order: [['id', 'DESC']] })
        const box = await addOutbox(later!.id, 'PENDING')
        expect((await previewStockMovementUndoUseCase.execute({ stockMovementId: fixture.movement.id, actor })).eligibility.blockedReasonCode).toBe('SUBSEQUENT_BC_UNDO_BLOCKED')
        await box.update({ status: 'CANCELLED' })
        expect((await previewStockMovementUndoUseCase.execute({ stockMovementId: fixture.movement.id, actor })).eligibility.canUndo).toBe(true)
        await box.update({ attemptCount: 1 })
        expect((await previewStockMovementUndoUseCase.execute({ stockMovementId: fixture.movement.id, actor })).eligibility.blockedReasonCode).toBe('SUBSEQUENT_BC_UNDO_BLOCKED')
    })

    it('allows never-attempted target PENDING but blocks FAILED even at zero attempts', async () => {
        const fixture = await setupStockIn()
        const box = await addOutbox(fixture.movement.id, 'PENDING')
        expect((await previewStockMovementUndoUseCase.execute({ stockMovementId: fixture.movement.id, actor })).eligibility.canUndo).toBe(true)
        await box.update({ status: 'FAILED' })
        expect((await previewStockMovementUndoUseCase.execute({ stockMovementId: fixture.movement.id, actor })).eligibility.blockedReasonCode).toBe('BC_UNDO_BLOCKED')
        expect((await box.reload()).status).toBe('FAILED')
    })

    it('hydrates a missing legacy creator and the reverse undo relation without hiding the original', async () => {
        const fixture = await setupStockIn()
        await fixture.movement.update({ CreatedByAccountId: null })
        const preview = await previewStockMovementUndoUseCase.execute({ stockMovementId: fixture.movement.id, actor })
        expect(preview.movement.CreatedByAccount).toBeNull()
        expect(preview.eligibility.canUndo).toBe(true)
        await undoStockMovementUseCase.execute({
            stockMovementId: fixture.movement.id, actor, data: { reasonCode: 'OTHER' },
        })
        const undone = await previewStockMovementUndoUseCase.execute({ stockMovementId: fixture.movement.id, actor })
        expect(undone.movement.id).toBe(Number(fixture.movement.id))
        expect(undone.movement.CreatedByAccount).toBeNull()
        expect(undone.undo.qtyAfter).toBe(-10)
        expect(undone.eligibility.blockedReasonCode).toBe('ALREADY_UNDONE')
    })

    it('blocks a non-null BC response via the presence projection without exposing JSON', async () => {
        const fixture = await setupStockIn()
        const box = await addOutbox(fixture.movement.id, 'PENDING')
        await box.update({ responsePayload: { evidence: 'local-test-only' } })
        const blocked = await previewStockMovementUndoUseCase.execute({ stockMovementId: fixture.movement.id, actor })
        expect(blocked.eligibility.blockedReasonCode).toBe('BC_UNDO_BLOCKED')
        expect(JSON.stringify(blocked)).not.toContain('local-test-only')
        await box.update({ responsePayload: null })
        expect((await previewStockMovementUndoUseCase.execute({ stockMovementId: fixture.movement.id, actor })).eligibility.canUndo).toBe(true)
    })
})
