import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TestContext } from 'vitest'
import { QueryTypes } from 'sequelize'
import type { Transaction } from 'sequelize'
import type { RepackingSourceBundleModel } from '../../../../src/models/RepackingSourceBundleModel'
import { stockInUseCase, stockOutManualUseCase, undoStockMovementUseCase, retryBcProductionEntryUseCase } from '../../../../src/usecases/stockMovement'
import { retryBcIntegrationLogUseCase } from '../../../../src/usecases/bcIntegration/logCenter/RetryBcIntegrationLogUseCase'
import { ensureStockMovementBcProductionEntryOutbox } from '../../../../src/usecases/stockMovement/helpers/StockMovementBcProductionEntryOutboxHelper'
import { bcIntegrationRunWriterUseCase } from '../../../../src/usecases/bcIntegration/run'
import { createTestInternalAccount, createTestQrBatch, ensureBasePermissions } from '../../../fixtures'
import { cleanTablesAndReseed } from '../../../setup'
import { ROLE_ID } from '../../../../src/constants/AppConstants'
import { badRequest } from '../../../../src/helpers/ErrorHelper'
import { createAdjustmentUseCase } from '../../../../src/usecases/adjustment'

let actor: { id: string; RoleId: string }
function latch() {
    let release!: () => void
    const promise = new Promise<void>((resolve) => { release = resolve })
    return { promise, release }
}

/** Hold the first real Item lock until the other transaction reaches its locking SELECT. */
async function withItemLockOrder<First, Second>(
    first: () => Promise<First>,
    second: () => Promise<Second>,
    { signal, onTestFinished }: Pick<TestContext, 'signal' | 'onTestFinished'>,
) {
    const { sequelize, Item } = DB_PRIMARY
    const ownerAcquired = latch()
    const contenderRequested = latch()
    const releaseOwner = latch()
    const hookName = 'stock-movement-undo-item-lock-order'
    let ownerTransaction: Transaction | undefined
    let contenderTransaction: Transaction | undefined
    let ownerHeld = false
    let ownerPaused = false
    const settle = <T>(operation: () => Promise<T>): Promise<PromiseSettledResult<T>> =>
        Promise.resolve().then(operation).then(
            (value) => ({ status: 'fulfilled' as const, value }),
            (reason) => ({ status: 'rejected' as const, reason }),
        )
    let firstRun: Promise<PromiseSettledResult<First>> | undefined
    let secondRun: Promise<PromiseSettledResult<Second>> | undefined
    const release = () => {
        releaseOwner.release()
        sequelize.removeHook('beforeQuery', hookName)
        sequelize.removeHook('afterQuery', hookName)
    }
    const drain = async () => {
        release()
        // Abort releases our barrier, not SQL; wait for started transactions to finish.
        await Promise.all([firstRun, secondRun])
    }
    type LockQuery = { model?: unknown; transaction?: Transaction; lock?: unknown }
    const isItemLock = (options: LockQuery) =>
        options.model === Item && options.transaction && options.lock === options.transaction.LOCK.UPDATE

    sequelize.addHook('beforeQuery', hookName, (options: LockQuery) => {
        if (!isItemLock(options)) return
        if (!ownerTransaction) {
            ownerTransaction = options.transaction
        } else if (options.transaction !== ownerTransaction) {
            expect(ownerHeld).toBe(true)
            contenderTransaction = options.transaction
            contenderRequested.release()
        }
    })
    sequelize.addHook('afterQuery', hookName, async (options: LockQuery) => {
        if (!isItemLock(options) || options.transaction !== ownerTransaction || ownerPaused) return
        ownerPaused = true
        ownerHeld = true
        ownerAcquired.release()
        await releaseOwner.promise
        ownerHeld = false
    })

    let abort!: () => void
    const aborted = new Promise<never>((_, reject) => {
        abort = () => {
            release()
            reject(signal.reason ?? new Error('Item lock ordering aborted'))
        }
    })
    signal.addEventListener('abort', abort, { once: true })
    // The runner stops awaiting a timed-out test body, so also register its drain with Vitest.
    onTestFinished(drain)
    try {
        signal.throwIfAborted()
        firstRun = settle(first)
        await Promise.race([
            aborted,
            ownerAcquired.promise,
            firstRun.then((result) => { throw result.status === 'rejected' ? result.reason : new Error('First operation completed without the Item lock barrier') }),
        ])
        signal.throwIfAborted()
        secondRun = settle(second)
        await Promise.race([
            aborted,
            contenderRequested.promise,
            secondRun.then((result) => { throw result.status === 'rejected' ? result.reason : new Error('Contender completed without requesting the Item lock') }),
        ])
        expect(contenderTransaction).toBeDefined()
        expect(contenderTransaction).not.toBe(ownerTransaction)
        releaseOwner.release()
        return await Promise.race([Promise.all([firstRun, secondRun] as const), aborted])
    } finally {
        signal.removeEventListener('abort', abort)
        await drain()
    }
}
const undo = (id: number) => undoStockMovementUseCase.execute({ stockMovementId: id, data: { reasonCode: 'OTHER', note: '  mistake  ' }, actor })
async function fixture() {
    const batch = await createTestQrBatch({ bundles: [{ index: 1, qty: 5 }, { index: 2, qty: 5 }] })
    const bundles = await DB_PRIMARY.QrBundle.findAll({ where: { QrBatchId: batch.id } })
    const bundleIds = bundles.map((bundle) => bundle.id)
    expect((await stockInUseCase.execute({ data: { bundleIds }, CreatedByAccountId: actor.id })).successCount).toBe(2)
    const movement = await DB_PRIMARY.StockMovement.findOne({ where: { refId: batch.id }, order: [['id', 'ASC']] })
    return { batch, bundleIds, movement: movement! }
}
async function outbox(id: number, status: 'PENDING' | 'PROCESSING' | 'FAILED' = 'PENDING') {
    return DB_PRIMARY.BcIntegrationOutbox.create({
        flowType: 'PRODUCTION_ENTRY', sourceType: 'STOCK_MOVEMENT', sourceId: String(id),
        idempotencyKey: `PRODUCTION_ENTRY:STOCK_MOVEMENT:${id}`, requestPayload: { entryNo: 123 },
        status, attemptCount: status === 'PROCESSING' ? 1 : 0,
        responsePayload: null, bcDocumentNo: null, bcEntryNo: null, processedAt: null,
        lastErrorCode: null, lastErrorMessage: null, nextRetryAt: null,
    })
}
const snapshot = (id: number, batchId: string) => ({
    stockMovementId: id, batchId, orderNo: 'RPO-1', documentNo: 'RPO-1', itemNo: 'ITEM-1',
    orderLineNo: 10000, outputQuantity2nd: 10, uom2nd: 'PC', unitOfMeasureCode: 'PC',
    pcQtyPerUom: 1, actualResourceCode: 'RESOURCE-1',
})

describe('Atomic whole-movement undo', () => {
    beforeAll(async () => {
        await ensureBasePermissions()
        const account = await createTestInternalAccount({ RoleId: ROLE_ID.ADMIN })
        actor = { id: account.id, RoleId: ROLE_ID.ADMIN }
    })
    beforeEach(async () => {
        // This suite creates adjustments too; reset their rows along with their code sequence.
        await cleanTablesAndReseed('tb_repacking_result_batch', 'tb_repacking_source_bundle',
            'tb_repacking_group', 'tb_repacking',
            'tb_bc_integration_runs', 'tb_bc_integration_outbox', 'tb_stock_movement_bundle',
            'tb_stock_movement', 'tb_qr_bundle', 'tb_qr_batch', 'tb_item', 'tb_product_master', 'tb_sequence')
    })
    afterEach(() => vi.restoreAllMocks())

    it('appends coded compensation/details, cancels target work, and preserves the original', async () => {
        const f = await fixture()
        const original = f.movement.get({ plain: true })
        const box = await outbox(f.movement.id)
        const result = await undo(f.movement.id)
        expect(result.movement).toMatchObject({ movementType: 'OUT', qty: 10, qtyBefore: 10, qtyAfter: 0 })
        expect(result.undoOf).toEqual({ id: Number(f.movement.id), movementCode: f.movement.movementCode })
        expect(result.movement.movementCode).toMatch(/^MOV-\d{4}-\d{5,}$/)
        expect((await f.movement.reload()).get({ plain: true })).toEqual(original)
        const compensation = await DB_PRIMARY.StockMovement.findByPk(result.movement.id)
        expect(compensation).toMatchObject({ UndoOfStockMovementId: f.movement.id, undoReasonCode: 'OTHER', undoNote: 'mistake', CreatedByAccountId: actor.id })
        expect(await DB_PRIMARY.StockMovementBundle.count({ where: { StockMovementId: result.movement.id } })).toBe(2)
        expect(Number((await DB_PRIMARY.Item.findByPk(f.batch.ItemId))!.stockPcs)).toBe(0)
        expect((await DB_PRIMARY.QrBundle.findAll()).every((bundle) => bundle.status === 'QR_GENERATED')).toBe(true)
        expect((await box.reload()).status).toBe('CANCELLED')
        expect(await DB_PRIMARY.BcIntegrationOutbox.count()).toBe(1)
        await expect(undo(f.movement.id)).rejects.toMatchObject({ num: 409, code: 'ALREADY_UNDONE' })
        await expect(undo(result.movement.id)).rejects.toMatchObject({ num: 400, code: 'UNSUPPORTED_MOVEMENT' })
    })

    it('undoes OUT using current stock and restores bundles to IN_STOCK without BC compensation', async () => {
        const f = await fixture()
        await stockOutManualUseCase.execute({ data: { bundleIds: f.bundleIds }, CreatedByAccountId: actor.id })
        const original = await DB_PRIMARY.StockMovement.findOne({ where: { refId: f.batch.id, movementType: 'OUT' } })
        const result = await undo(original!.id)
        expect(result.movement).toMatchObject({ movementType: 'IN', qty: 10, qtyBefore: 0, qtyAfter: 10 })
        expect((await DB_PRIMARY.QrBundle.findAll()).every((bundle) => bundle.status === 'IN_STOCK')).toBe(true)
        expect(await DB_PRIMARY.BcIntegrationOutbox.count()).toBe(0)
    })

    it('blocks target JSON evidence without mutations, then permits a clean null-payload cancellation', async () => {
        const f = await fixture()
        const box = await outbox(f.movement.id)
        await box.update({ responsePayload: { evidence: 'local-test-only' } })
        await expect(undo(f.movement.id)).rejects.toMatchObject({ num: 400, code: 'BC_UNDO_BLOCKED' })
        expect(await DB_PRIMARY.StockMovement.count()).toBe(1)
        expect(Number((await DB_PRIMARY.Item.findByPk(f.batch.ItemId))!.stockPcs)).toBe(10)
        expect((await DB_PRIMARY.QrBundle.findAll()).every((bundle) => bundle.status === 'IN_STOCK')).toBe(true)
        expect((await box.reload()).status).toBe('PENDING')
        await box.update({ responsePayload: null })
        expect((await undo(f.movement.id)).movement.qtyAfter).toBe(0)
        expect((await box.reload()).status).toBe('CANCELLED')
    })

    it('rolls back ledger, sequence, bundle, stock and cancellation on a late write failure', async () => {
        const f = await fixture()
        const box = await outbox(f.movement.id)
        const beforeCount = await DB_PRIMARY.StockMovement.count()
        const [beforeSequences] = await DB_PRIMARY.sequelize.query('SELECT * FROM tb_sequence ORDER BY name, period')
        vi.spyOn(DB_PRIMARY.BcIntegrationOutbox, 'update').mockRejectedValueOnce(new Error('cancel write failed'))
        await expect(undo(f.movement.id)).rejects.toThrow('cancel write failed')
        expect(await DB_PRIMARY.StockMovement.count()).toBe(beforeCount)
        expect(Number((await DB_PRIMARY.Item.findByPk(f.batch.ItemId))!.stockPcs)).toBe(10)
        expect((await DB_PRIMARY.QrBundle.findAll()).every((bundle) => bundle.status === 'IN_STOCK')).toBe(true)
        expect((await box.reload()).status).toBe('PENDING')
        const [afterSequences] = await DB_PRIMARY.sequelize.query('SELECT * FROM tb_sequence ORDER BY name, period')
        expect(afterSequences).toEqual(beforeSequences)
    })

    it('serializes duplicate submissions and rejects the loser with ALREADY_UNDONE', async () => {
        const f = await fixture()
        const results = await Promise.allSettled([undo(f.movement.id), undo(f.movement.id)])
        expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
        const rejected = results.find((result) => result.status === 'rejected')
        expect(rejected && rejected.status === 'rejected' && rejected.reason).toMatchObject({ num: 409, code: 'ALREADY_UNDONE' })
        expect(await DB_PRIMARY.StockMovement.count({ where: { UndoOfStockMovementId: f.movement.id } })).toBe(1)
    })

    it('rejects changed stock/bundle and later BC evidence before making any compensation', async () => {
        const f = await fixture()
        await DB_PRIMARY.Item.update({ stockPcs: 5 }, { where: { id: f.batch.ItemId } })
        await expect(undo(f.movement.id)).rejects.toMatchObject({ num: 400, code: 'INSUFFICIENT_STOCK' })
        await DB_PRIMARY.Item.update({ stockPcs: 10 }, { where: { id: f.batch.ItemId } })
        await DB_PRIMARY.QrBundle.update({ piecesCount: 4 }, { where: { id: f.bundleIds[0] } })
        await expect(undo(f.movement.id)).rejects.toMatchObject({ num: 400, code: 'BUNDLE_DATA_MISMATCH' })
        await DB_PRIMARY.QrBundle.update({ piecesCount: 5 }, { where: { id: f.bundleIds[0] } })
        await stockOutManualUseCase.execute({ data: { bundleIds: [f.bundleIds[0]] }, CreatedByAccountId: actor.id })
        await stockInUseCase.execute({ data: { bundleIds: [f.bundleIds[0]] }, CreatedByAccountId: actor.id })
        const later = await DB_PRIMARY.StockMovement.findOne({ where: { refId: f.batch.id, movementType: 'IN' }, order: [['id', 'DESC']] })
        const laterBox = await outbox(later!.id)
        await expect(undo(f.movement.id)).rejects.toMatchObject({ num: 400, code: 'SUBSEQUENT_BC_UNDO_BLOCKED' })
        expect((await laterBox.reload()).status).toBe('PENDING')
        expect(await DB_PRIMARY.StockMovement.count({ where: { UndoOfStockMovementId: f.movement.id } })).toBe(0)
        await laterBox.update({ status: 'CANCELLED' })
        const allowedCycle = await undo(f.movement.id)
        expect(allowedCycle.movement).toMatchObject({ qty: 10, qtyBefore: 10, qtyAfter: 0 })
        expect((await DB_PRIMARY.QrBundle.findAll()).every((bundle) => bundle.status === 'QR_GENERATED')).toBe(true)
    })

    it('releases the paused owner and removes query hooks when ordering is aborted', async (context) => {
        const f = await fixture()
        const controller = new AbortController()
        const reason = new Error('Controlled ordering abort')
        const removeHook = vi.spyOn(DB_PRIMARY.sequelize, 'removeHook')
        await expect(withItemLockOrder(
            () => undo(f.movement.id),
            async () => { controller.abort(reason) },
            { signal: controller.signal, onTestFinished: context.onTestFinished },
        )).rejects.toBe(reason)
        expect(removeHook).toHaveBeenCalledWith('beforeQuery', 'stock-movement-undo-item-lock-order')
        expect(removeHook).toHaveBeenCalledWith('afterQuery', 'stock-movement-undo-item-lock-order')
        expect(Number((await DB_PRIMARY.Item.findByPk(f.batch.ItemId))!.stockPcs)).toBe(0)
        expect(await DB_PRIMARY.StockMovement.count({ where: { UndoOfStockMovementId: f.movement.id } })).toBe(1)
    })

    it.for(['undo-first', 'scan-first'] as const)('serializes scan OUT versus undo without double consumption (%s)', async (order, context) => {
        const f = await fixture()
        const submitUndo = () => undo(f.movement.id)
        const scan = () => stockOutManualUseCase.execute({ data: { bundleIds: f.bundleIds }, CreatedByAccountId: actor.id })
        const results = order === 'undo-first'
            ? await withItemLockOrder(submitUndo, scan, context)
            : await withItemLockOrder(scan, submitUndo, context)
        const undoResult = results[order === 'undo-first' ? 0 : 1]
        const scanResult = results[order === 'undo-first' ? 1 : 0]
        if (scanResult.status === 'rejected') throw scanResult.reason
        if (order === 'undo-first') {
            if (undoResult.status === 'rejected') throw undoResult.reason
            expect(scanResult).toMatchObject({ status: 'fulfilled', value: { successCount: 0, failedCount: 2 } })
            expect(scanResult.value).toMatchObject({
                results: f.bundleIds.map((bundleId: string) => ({ bundleId, status: 'FAILED', reason: 'INVALID_BUNDLE_STATUS' })),
            })
        } else {
            expect(scanResult).toMatchObject({ status: 'fulfilled', value: { successCount: 2, failedCount: 0 } })
            expect(undoResult).toMatchObject({ status: 'rejected', reason: { num: 400, code: 'INSUFFICIENT_STOCK' } })
        }
        const item = await DB_PRIMARY.Item.findByPk(f.batch.ItemId)
        expect(Number(item!.stockPcs)).toBe(0)
        const bundles = await DB_PRIMARY.QrBundle.findAll()
        const winnerStatus = order === 'undo-first' ? 'QR_GENERATED' : 'STOCK_OUT'
        expect(bundles.every((bundle) => bundle.status === winnerStatus)).toBe(true)
        const deductions = await DB_PRIMARY.StockMovement.findAll({ where: { movementType: 'OUT' } })
        expect(deductions).toHaveLength(1)
        expect(Number(deductions[0].qty)).toBe(10)
        expect(deductions[0].UndoOfStockMovementId == null).toBe(order === 'scan-first')
        expect(await DB_PRIMARY.StockMovementBundle.count({ where: { StockMovementId: deductions[0].id } })).toBe(2)
    })

    it.for(['undo-first', 'adjustment-first'] as const)('serializes adjustment versus undo with valid snapshots and one deduction (%s)', async (order, context) => {
        const f = await fixture()
        const item = await DB_PRIMARY.Item.findByPk(f.batch.ItemId)
        const submitUndo = () => undo(f.movement.id)
        const adjust = () => createAdjustmentUseCase.execute({
            data: { groups: [{ ProductMasterId: item!.ProductMasterId, sourceLengthMm: item!.lengthMm, sourceBundleIds: f.bundleIds, results: [] }] },
            CreatedByAccountId: actor.id,
        })
        const results = order === 'undo-first'
            ? await withItemLockOrder(submitUndo, adjust, context)
            : await withItemLockOrder(adjust, submitUndo, context)
        const undoResult = results[order === 'undo-first' ? 0 : 1]
        const adjustment = results[order === 'undo-first' ? 1 : 0]
        if (adjustment.status === 'rejected') throw adjustment.reason
        if (order === 'undo-first') {
            if (undoResult.status === 'rejected') throw undoResult.reason
        } else {
            expect(undoResult).toMatchObject({ status: 'rejected', reason: { num: 400, code: 'INSUFFICIENT_STOCK' } })
        }
        expect(await DB_PRIMARY.Repacking.count()).toBe(1)
        expect(Number((await item!.reload()).stockPcs)).toBe(0)
        expect((await DB_PRIMARY.QrBundle.findAll()).every((bundle) => bundle.status === 'INVALID')).toBe(true)
        const sources: RepackingSourceBundleModel[] = await DB_PRIMARY.RepackingSourceBundle.findAll()
        expect(sources).toHaveLength(2)
        expect(sources.every((source) => source.previousStatus === (order === 'undo-first' ? 'QR_GENERATED' : 'IN_STOCK'))).toBe(true)
        expect(sources.every((source) => Boolean(source.isStockDeducted) === (order === 'adjustment-first'))).toBe(true)
        const deductions = await DB_PRIMARY.StockMovement.findAll({ where: { movementType: 'OUT' } })
        expect(deductions).toHaveLength(1)
        expect(Number(deductions[0].qty)).toBe(10)
        expect(deductions[0].refType).toBe(order === 'undo-first' ? 'BATCH' : 'REPACKING')
        expect(deductions[0].UndoOfStockMovementId == null).toBe(order === 'adjustment-first')
        expect(await DB_PRIMARY.StockMovementBundle.count({ where: { StockMovementId: deductions[0].id } })).toBe(2)
    })

    it('blocks worker-won claim and lets cancelled work remain unclaimable', async () => {
        const f = await fixture()
        const box = await outbox(f.movement.id)
        // Same row-lock/status transition as worker claim; this test does not call BC/Redis.
        await DB_PRIMARY.sequelize.transaction(async (transaction) => {
            await DB_PRIMARY.BcIntegrationOutbox.findByPk(box.id, { transaction, lock: transaction.LOCK.UPDATE })
            await box.update({ status: 'PROCESSING', attemptCount: 1 }, { transaction })
        })
        await expect(undo(f.movement.id)).rejects.toMatchObject({ num: 400, code: 'BC_UNDO_BLOCKED' })
        expect(await DB_PRIMARY.StockMovement.count()).toBe(1)
        await box.update({ status: 'PENDING', attemptCount: 0 })
        await undo(f.movement.id)
        const claimable = await DB_PRIMARY.sequelize.query<{ id: number }>(
            'SELECT id FROM tb_bc_integration_outbox WHERE id = :id AND status IN (:statuses)',
            { replacements: { id: box.id, statuses: ['PENDING', 'RETRY_SCHEDULED'] }, type: QueryTypes.SELECT }
        )
        expect(claimable).toEqual([])
    })

    it('waits for an actual worker-equivalent outbox lock and rejects after claim commits', async () => {
        const f = await fixture()
        const box = await outbox(f.movement.id)
        const claimedLock = latch()
        const releaseClaim = latch()
        const undoReachedLock = latch()
        const originalFind = DB_PRIMARY.BcIntegrationOutbox.findAll.bind(DB_PRIMARY.BcIntegrationOutbox)
        vi.spyOn(DB_PRIMARY.BcIntegrationOutbox, 'findAll').mockImplementation((async (options: any) => {
            if (options.lock) undoReachedLock.release()
            return originalFind(options)
        }) as any)
        const claim = DB_PRIMARY.sequelize.transaction(async (transaction) => {
            await DB_PRIMARY.BcIntegrationOutbox.findByPk(box.id, { transaction, lock: transaction.LOCK.UPDATE })
            claimedLock.release()
            await releaseClaim.promise
            await box.update({ status: 'PROCESSING', attemptCount: 1 }, { transaction })
        })
        await claimedLock.promise
        const submit = undo(f.movement.id).then((value) => ({ value, error: null }), (error) => ({ value: null, error }))
        try {
            await Promise.race([
                undoReachedLock.promise,
                submit.then(({ error }) => { throw error ?? new Error('Undo completed before reaching the outbox lock') }),
            ])
        } finally {
            releaseClaim.release()
        }
        await claim
        expect((await submit).error).toMatchObject({ num: 400, code: 'BC_UNDO_BLOCKED' })
        expect(await DB_PRIMARY.StockMovement.count()).toBe(1)
        expect(Number((await DB_PRIMARY.Item.findByPk(f.batch.ItemId))!.stockPcs)).toBe(10)
    })

    it('makes a waiting worker-equivalent claim observe CANCELLED after undo commits', async () => {
        const f = await fixture()
        const box = await outbox(f.movement.id)
        const cancelledInTransaction = latch()
        const allowUndoCommit = latch()
        const workerReachedLock = latch()
        const originalUpdate = DB_PRIMARY.BcIntegrationOutbox.update.bind(DB_PRIMARY.BcIntegrationOutbox)
        vi.spyOn(DB_PRIMARY.BcIntegrationOutbox, 'update').mockImplementation((async (values: any, options: any) => {
            const result = await originalUpdate(values, options)
            if (values.status === 'CANCELLED') {
                cancelledInTransaction.release()
                await allowUndoCommit.promise
            }
            return result
        }) as any)
        const submit = undo(f.movement.id)
        await Promise.race([
            cancelledInTransaction.promise,
            submit.then(() => { throw new Error('Undo completed before reaching outbox cancellation') }),
        ])
        const claim = DB_PRIMARY.sequelize.transaction(async (transaction) => {
            workerReachedLock.release()
            const current = await DB_PRIMARY.BcIntegrationOutbox.findByPk(box.id, { transaction, lock: transaction.LOCK.UPDATE })
            return current!.status
        })
        try {
            await workerReachedLock.promise
        } finally {
            allowUndoCommit.release()
        }
        await submit
        expect(await claim).toBe('CANCELLED')
        expect(Number((await DB_PRIMARY.Item.findByPk(f.batch.ItemId))!.stockPcs)).toBe(0)
    })

    it('prevents resurrection from both retry endpoints and internal ensure', async () => {
        const f = await fixture()
        const box = await outbox(f.movement.id)
        const run = await bcIntegrationRunWriterUseCase.createRun({
            direction: 'EORDERING_TO_BC', domain: 'PRODUCTION_ENTRY', action: 'PUSH', triggerType: 'EVENT',
            sourceType: 'STOCK_MOVEMENT', sourceId: String(f.movement.id), referenceType: 'OUTBOX', referenceId: String(box.id),
        })
        await bcIntegrationRunWriterUseCase.markFinal({ runId: run.id, status: 'FAILED', retryable: true })
        await undo(f.movement.id)
        await expect(retryBcProductionEntryUseCase.execute({ stockMovementId: f.movement.id })).rejects.toMatchObject({ num: 400 })
        await expect(retryBcIntegrationLogUseCase.execute({ routeParams: { runId: run.id }, triggeredByAccountId: actor.id })).rejects.toMatchObject({ num: 400 })
        await expect(DB_PRIMARY.sequelize.transaction((transaction) =>
            ensureStockMovementBcProductionEntryOutbox({ snapshot: snapshot(f.movement.id, f.batch.id), transaction, ItemId: f.batch.ItemId })
        )).rejects.toMatchObject({ num: 400 })
        expect((await box.reload()).status).toBe('CANCELLED')
        expect(await DB_PRIMARY.BcIntegrationOutbox.count()).toBe(1)
        expect(await DB_PRIMARY.BcIntegrationRun.count()).toBe(1)
    })

    it.each(['PENDING', 'SUCCESS'] as const)('uses the minimal existing-outbox projection for %s sources', async (status) => {
        const f = await fixture()
        const box = await outbox(f.movement.id)
        await box.update({ status })
        const lookup = vi.spyOn(DB_PRIMARY.BcIntegrationOutbox, 'findOne')
        const result = await DB_PRIMARY.sequelize.transaction((transaction) =>
            ensureStockMovementBcProductionEntryOutbox({
                snapshot: snapshot(f.movement.id, f.batch.id), transaction, ItemId: f.batch.ItemId,
            })
        )
        expect(lookup).toHaveBeenCalledWith(expect.objectContaining({
            attributes: ['id', 'status', 'requestPayload'], lock: 'UPDATE',
        }))
        expect(result.outboxId).toBe(String(box.id))
        expect(result.enqueued).toBe(status === 'PENDING')
        expect((await box.reload()).status).toBe(status)
        expect(box.requestPayload.entryNo).toBe(123)
        expect(await DB_PRIMARY.BcIntegrationOutbox.count()).toBe(1)
        if (status === 'PENDING') {
            expect(box.requestPayload.outputQuantity2nd).toBe(10)
            expect(result.runId).not.toBeNull()
        } else {
            expect(result.runId).toBeNull()
        }
    })

    it('rejects refreshing a processing outbox without changing payload or creating a run', async () => {
        const f = await fixture()
        const box = await outbox(f.movement.id, 'PROCESSING')
        const before = box.get({ plain: true })
        const createRun = vi.spyOn(bcIntegrationRunWriterUseCase, 'createRun')
        await expect(DB_PRIMARY.sequelize.transaction((transaction) =>
            ensureStockMovementBcProductionEntryOutbox({
                snapshot: snapshot(f.movement.id, f.batch.id), transaction, ItemId: f.batch.ItemId,
            })
        )).rejects.toMatchObject(badRequest('BcProductionEntryOutboxProcessing'))
        expect((await box.reload()).get({ plain: true })).toEqual(before)
        expect(createRun).not.toHaveBeenCalled()
        expect(await DB_PRIMARY.BcIntegrationOutbox.count()).toBe(1)
    })

    it('rejects cancelled outboxes even when their source was not undone', async () => {
        const f = await fixture()
        const box = await outbox(f.movement.id)
        await box.update({ status: 'CANCELLED' })
        await expect(retryBcProductionEntryUseCase.execute({ stockMovementId: f.movement.id })).rejects.toMatchObject({ num: 400 })
        await expect(DB_PRIMARY.sequelize.transaction((transaction) =>
            ensureStockMovementBcProductionEntryOutbox({ snapshot: snapshot(f.movement.id, f.batch.id), transaction, ItemId: f.batch.ItemId })
        )).rejects.toMatchObject({ num: 400 })
        expect((await box.reload()).status).toBe('CANCELLED')
    })
})
