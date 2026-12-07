/**
 * ListStockMovements Integration Tests
 */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import {
    listStockMovementsUseCase,
    stockInUseCase as actualStockInUseCase,
} from '../../../../src/usecases/stockMovement'
import { cleanTablesAndReseed } from '../../../setup'
import { createTestInternalAccount, createTestQrBatch } from '../../../fixtures'
import { ROLE_ID, STOCK_MOVEMENT } from '../../../../src/constants/AppConstants'
import { todaySgDateOnly } from '../../../../src/helpers/TimeHelper'
import { undoStockMovementUseCase } from '../../../../src/usecases/stockMovement'
import { ensureBasePermissions } from '../../../fixtures'

const CREATOR_FULL_NAME = 'Stock Movement Creator'
let creatorAccount: { id: string }

/** Create movements with the account later asserted by list responses. */
const stockInUseCase = {
    execute: (data: unknown) => actualStockInUseCase.execute({
        data,
        CreatedByAccountId: creatorAccount.id,
    }),
}

describe('ListStockMovements', () => {
    beforeAll(async () => {
        await ensureBasePermissions()
        creatorAccount = await createTestInternalAccount({
            RoleId: ROLE_ID.ADMIN,
            fullName: CREATOR_FULL_NAME,
        })
    })

    it('returns compensation relations and preliminary actions with stable code search', async () => {
        const batch = await createTestQrBatch({ bundles: [{ index: 1, qty: 10 }] })
        const bundle = await DB_PRIMARY.QrBundle.findOne({ where: { QrBatchId: batch.id } })
        await stockInUseCase.execute({ bundleIds: [bundle!.id] })
        const original = await DB_PRIMARY.StockMovement.findOne({ where: { refId: batch.id } })
        const actor = { id: creatorAccount.id, RoleId: ROLE_ID.ADMIN }
        const allowed = await listStockMovementsUseCase.execute({ ItemId: batch.ItemId }, actor)
        expect(allowed.records[0].actions.undo).toEqual({ canPreview: true, blockedReasonCode: null, blockedReasonMessage: null })
        const undone = await undoStockMovementUseCase.execute({ stockMovementId: original!.id, data: { reasonCode: 'OTHER' }, actor })
        const result = await listStockMovementsUseCase.execute({ ItemId: batch.ItemId }, actor)
        expect(result.count).toBe(2)
        const source = result.records.find((record) => record.id === Number(original!.id))!
        const compensation = result.records.find((record) => record.id === undone.movement.id)!
        expect(source.undoneBy).toEqual({ id: undone.movement.id, movementCode: undone.movement.movementCode })
        expect(source.actions.undo.blockedReasonCode).toBe('ALREADY_UNDONE')
        expect(compensation.undoOf).toEqual(undone.undoOf)
        expect(compensation.actions.undo.blockedReasonCode).toBe('UNSUPPORTED_MOVEMENT')
        const byCode = await listStockMovementsUseCase.execute({ search: undone.movement.movementCode }, actor)
        expect(byCode.records).toHaveLength(1)
        expect(byCode.records[0].id).toBe(undone.movement.id)
        expect((await listStockMovementsUseCase.execute({ search: 'MOV-%' }, actor)).count).toBe(0)
        expect((await listStockMovementsUseCase.execute({ search: batch.batchCode }, actor)).count).toBe(2)
    })

    it('orders equal timestamps by descending ID without pagination duplication', async () => {
        const batch = await createTestQrBatch({ bundles: [{ index: 1, qty: 10 }] })
        const bundle = await DB_PRIMARY.QrBundle.findOne({ where: { QrBatchId: batch.id } })
        await stockInUseCase.execute({ bundleIds: [bundle!.id] })
        const original = await DB_PRIMARY.StockMovement.findOne({ where: { refId: batch.id } })
        const actor = { id: creatorAccount.id, RoleId: ROLE_ID.ADMIN }
        const result = await undoStockMovementUseCase.execute({ stockMovementId: original!.id, data: { reasonCode: 'OTHER' }, actor })
        await DB_PRIMARY.StockMovement.update({ createdAt: new Date('2026-10-13T00:00:00Z') }, { where: { ItemId: batch.ItemId }, silent: true })
        const first = await listStockMovementsUseCase.execute({ ItemId: batch.ItemId, pageSize: 1, page: 1 }, actor)
        const second = await listStockMovementsUseCase.execute({ ItemId: batch.ItemId, pageSize: 1, page: 2 }, actor)
        expect(first.records[0].id).toBe(result.movement.id)
        expect(second.records[0].id).toBe(Number(original!.id))
        expect(first.records[0].undoOf?.id).toBe(Number(original!.id))
    })

    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_bc_integration_runs',
            'tb_bc_integration_outbox',
            'tb_stock_movement_bundle',
            'tb_stock_movement',
            'tb_qr_bundle',
            'tb_qr_batch',
            'tb_item',
            'tb_product_master',
            'tb_project',
            'tb_customer',
            'tb_sequence'
        )
    })

    it('should list stock movements with pagination', async () => {
        const batch = await createTestQrBatch({
            bundles: [
                { index: 1, qty: 10 },
                { index: 2, qty: 5 },
            ],
        })

        const { QrBundle } = (global as any).DB_PRIMARY
        const bundles = await QrBundle.findAll({ where: { QrBatchId: batch.id } })
        const bundleIds = bundles.map((b: any) => b.id)

        await stockInUseCase.execute({ bundleIds })

        const result = await listStockMovementsUseCase.execute({ page: 1, pageSize: 10 })

        expect(result.count).toBe(1)
        expect(result.records.length).toBe(1)
        expect(result.page).toBe(1)
        expect(result.pageSize).toBe(10)
        expect(result.records[0].CreatedByAccountId).toBe(creatorAccount.id)
        expect(result.records[0].CreatedByAccount).toMatchObject({
            id: creatorAccount.id,
            fullName: CREATOR_FULL_NAME,
        })
    })

    it('should return null creator for historical stock movements', async () => {
        const batch = await createTestQrBatch({
            bundles: [{ index: 1, qty: 10 }],
        })

        const { QrBundle, StockMovement } = (global as any).DB_PRIMARY
        const bundle = await QrBundle.findOne({ where: { QrBatchId: batch.id } })

        await stockInUseCase.execute({ bundleIds: [bundle.id] })
        // Simulate a row created before author tracking was introduced.
        await StockMovement.update(
            { CreatedByAccountId: null },
            { where: { ItemId: batch.ItemId } }
        )

        const result = await listStockMovementsUseCase.execute({ page: 1, pageSize: 10 })

        expect(result.records[0].CreatedByAccountId).toBeNull()
        expect(result.records[0].CreatedByAccount).toBeNull()
    })

    it('should filter by ItemId, movementType, and refType', async () => {
        const batch = await createTestQrBatch({
            bundles: [{ index: 1, qty: 10 }],
        })

        const { QrBundle } = (global as any).DB_PRIMARY
        const bundles = await QrBundle.findAll({ where: { QrBatchId: batch.id } })
        const bundleIds = bundles.map((b: any) => b.id)

        await stockInUseCase.execute({ bundleIds })

        const result = await listStockMovementsUseCase.execute({
            ItemId: batch.ItemId,
            movementType: STOCK_MOVEMENT.TYPE.IN,
            refType: STOCK_MOVEMENT.REF_TYPE.BATCH,
            page: 1,
            pageSize: 10,
        })

        expect(result.count).toBe(1)
        expect(result.records[0].ItemId).toBe(batch.ItemId)
        expect(result.records[0].movementType).toBe(STOCK_MOVEMENT.TYPE.IN)
        expect(result.records[0].refType).toBe(STOCK_MOVEMENT.REF_TYPE.BATCH)
    })

    it('should search by refCode', async () => {
        const batch = await createTestQrBatch({
            bundles: [{ index: 1, qty: 10 }],
        })

        const { QrBundle } = (global as any).DB_PRIMARY
        const bundles = await QrBundle.findAll({ where: { QrBatchId: batch.id } })
        const bundleIds = bundles.map((b: any) => b.id)

        await stockInUseCase.execute({ bundleIds })

        const result = await listStockMovementsUseCase.execute({
            search: batch.batchCode.slice(0, 8),
            page: 1,
            pageSize: 10,
        })

        expect(result.count).toBe(1)
        expect(result.records[0].refCode).toBe(batch.batchCode)
    })

    it('should filter by createdAt date', async () => {
        const batch = await createTestQrBatch({
            bundles: [{ index: 1, qty: 10 }],
        })

        const { QrBundle } = (global as any).DB_PRIMARY
        const bundles = await QrBundle.findAll({ where: { QrBatchId: batch.id } })
        const bundleIds = bundles.map((b: any) => b.id)

        await stockInUseCase.execute({ bundleIds })

        const today = todaySgDateOnly()
        const result = await listStockMovementsUseCase.execute({
            createdAt: today,
            page: 1,
            pageSize: 10,
        })

        expect(result.count).toBe(1)
    })

    it('should accept timezone param for createdAt filter', async () => {
        const batch = await createTestQrBatch({
            bundles: [{ index: 1, qty: 10 }],
        })

        const { QrBundle } = (global as any).DB_PRIMARY
        const bundles = await QrBundle.findAll({ where: { QrBatchId: batch.id } })
        const bundleIds = bundles.map((b: any) => b.id)

        await stockInUseCase.execute({ bundleIds })

        const today = todaySgDateOnly()
        const result = await listStockMovementsUseCase.execute({
            createdAt: today,
            timezone: 'Asia/Singapore',
            page: 1,
            pageSize: 10,
        })

        expect(result.count).toBe(1)
    })
})
