import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestInternalAccount, createTestQrBatch, ensureBasePermissions } from '../../../fixtures'
import { cleanTablesAndReseed } from '../../../setup'
import { ROLE_ID } from '../../../../src/constants/AppConstants'
import { stockInUseCase, undoStockMovementUseCase } from '../../../../src/usecases/stockMovement'
import { bcIntegrationRunWriterUseCase } from '../../../../src/usecases/bcIntegration/run'
import { ListBcIntegrationLogsUseCase } from '../../../../src/usecases/bcIntegration/logCenter/ListBcIntegrationLogsUseCase'
import { GetBcIntegrationLogDetailUseCase } from '../../../../src/usecases/bcIntegration/logCenter/GetBcIntegrationLogDetailUseCase'

let actor: { id: string; RoleId: string }
describe('Log Center actions after Stock Movement undo', () => {
    beforeAll(async () => {
        await ensureBasePermissions()
        const account = await createTestInternalAccount({ RoleId: ROLE_ID.ADMIN })
        actor = { id: account.id, RoleId: ROLE_ID.ADMIN }
    })
    beforeEach(async () => {
        await cleanTablesAndReseed('tb_bc_integration_runs', 'tb_bc_integration_outbox', 'tb_stock_movement_bundle',
            'tb_stock_movement', 'tb_qr_bundle', 'tb_qr_batch', 'tb_item', 'tb_product_master', 'tb_sequence')
    })

    it('preserves action shapes while current outbox and undo relation disable retry', async () => {
        const batch = await createTestQrBatch({ bundles: [{ index: 1, qty: 5 }] })
        const bundle = await DB_PRIMARY.QrBundle.findOne({ where: { QrBatchId: batch.id } })
        await stockInUseCase.execute({ data: { bundleIds: [bundle!.id] }, CreatedByAccountId: actor.id })
        const movement = await DB_PRIMARY.StockMovement.findOne({ where: { refId: batch.id } })
        const box = await DB_PRIMARY.BcIntegrationOutbox.create({
            flowType: 'PRODUCTION_ENTRY', sourceType: 'STOCK_MOVEMENT', sourceId: String(movement!.id),
            idempotencyKey: `PRODUCTION_ENTRY:STOCK_MOVEMENT:${movement!.id}`, requestPayload: {},
            status: 'FAILED', attemptCount: 0,
        })
        const run = await bcIntegrationRunWriterUseCase.createRun({
            direction: 'EORDERING_TO_BC', domain: 'PRODUCTION_ENTRY', action: 'PUSH', triggerType: 'EVENT',
            sourceType: 'STOCK_MOVEMENT', sourceId: String(movement!.id), referenceType: 'OUTBOX', referenceId: String(box.id),
        })
        await bcIntegrationRunWriterUseCase.markFinal({ runId: run.id, status: 'FAILED', retryable: true })
        const list = new ListBcIntegrationLogsUseCase()
        const detail = new GetBcIntegrationLogDetailUseCase()
        expect((await list.execute({})).records[0].actions).toEqual({ canRetry: true, retryDisabledReason: null })
        expect((await detail.execute({ runId: run.id })).run.actions.canRetry).toBe(true)
        await box.update({ status: 'CANCELLED' })
        expect((await list.execute({})).records[0].actions.canRetry).toBe(false)
        expect((await detail.execute({ runId: run.id })).run.actions.canRetry).toBe(false)
        await box.update({ status: 'PENDING' })
        await undoStockMovementUseCase.execute({ stockMovementId: movement!.id, data: { reasonCode: 'OTHER' }, actor })
        const afterList = (await list.execute({})).records[0]
        const afterDetail = await detail.execute({ runId: run.id })
        expect(afterList.actions).toMatchObject({ canRetry: false, retryDisabledReason: expect.any(String) })
        expect(afterDetail.run.actions).toEqual(afterList.actions)
        expect(Object.keys(afterList.actions).sort()).toEqual(['canRetry', 'retryDisabledReason'])
        expect(afterDetail.details.outbox?.status).toBe('CANCELLED')
        expect(afterList).not.toHaveProperty('requestPayload')
    })
})
