/**
 * StockOut Manual Integration Tests
 */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import {
    stockInUseCase as actualStockInUseCase,
    stockOutManualUseCase as actualStockOutManualUseCase,
} from '../../../../src/usecases/stockMovement'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestPanelProduct,
    createTestQrBatch,
    createTestInternalAccount,
} from '../../../fixtures'
import { QR_BUNDLE, ROLE_ID, STOCK_MOVEMENT } from '../../../../src/constants/AppConstants'

let creatorAccount: { id: string }

/** Execute Stock In setup with a valid movement creator. */
const stockInUseCase = {
    execute: (data: unknown) => actualStockInUseCase.execute({
        data,
        CreatedByAccountId: creatorAccount.id,
    }),
}

/** Execute Stock Out Manual with the suite's authenticated creator. */
const stockOutManualUseCase = {
    execute: (data: unknown) => actualStockOutManualUseCase.execute({
        data,
        CreatedByAccountId: creatorAccount.id,
    }),
}

async function setupBatchAndStockIn(params?: { bundles?: Array<{ index: number; qty: number }> }) {
    const product = await createTestPanelProduct({ thicknessMm: 80 })
    const batch = await createTestQrBatch({
        ProductMasterId: product.id,
        bundles: params?.bundles || [
            { index: 1, qty: 10 },
            { index: 2, qty: 5 },
        ],
    })

    const { QrBundle } = (global as any).DB_PRIMARY
    const bundles = await QrBundle.findAll({ where: { QrBatchId: batch.id } })
    const bundleIds = bundles.map((b: any) => b.id)

    const stockInResult = await stockInUseCase.execute({ bundleIds })
    if (stockInResult.successCount !== bundleIds.length) {
        throw new Error('StockIn setup failed')
    }

    return { batch, bundleIds }
}

async function setupSecondBatchAndStockIn() {
    const product = await createTestPanelProduct({ panelType: 'X1', thicknessMm: 80 })
    const batch = await createTestQrBatch({
        ProductMasterId: product.id,
        bundles: [{ index: 1, qty: 7 }],
    })

    const { QrBundle } = (global as any).DB_PRIMARY
    const bundles = await QrBundle.findAll({ where: { QrBatchId: batch.id } })
    const bundleIds = bundles.map((b: any) => b.id)

    const stockInResult = await stockInUseCase.execute({ bundleIds })
    if (stockInResult.successCount !== bundleIds.length) {
        throw new Error('StockIn setup failed')
    }

    return { batch, bundleIds }
}

async function setupTwoBatchesSameItemAndStockIn() {
    const product = await createTestPanelProduct({ panelType: 'XS' })

    const batchA = await createTestQrBatch({
        ProductMasterId: product.id,
        bundles: [
            { index: 1, qty: 4 },
            { index: 2, qty: 6 },
        ],
    })

    const batchB = await createTestQrBatch({
        ProductMasterId: product.id,
        bundles: [{ index: 1, qty: 5 }],
    })

    const { QrBundle } = (global as any).DB_PRIMARY
    const bundlesA = await QrBundle.findAll({ where: { QrBatchId: batchA.id } })
    const bundlesB = await QrBundle.findAll({ where: { QrBatchId: batchB.id } })
    const bundleIdsA = bundlesA.map((b: any) => b.id)
    const bundleIdsB = bundlesB.map((b: any) => b.id)

    const stockInA = await stockInUseCase.execute({ bundleIds: bundleIdsA })
    const stockInB = await stockInUseCase.execute({ bundleIds: bundleIdsB })
    if (
        stockInA.successCount !== bundleIdsA.length ||
        stockInB.successCount !== bundleIdsB.length
    ) {
        throw new Error('StockIn setup failed')
    }

    return { batchA, batchB, bundleIdsA, bundleIdsB }
}

describe('StockOutManual', () => {
    beforeAll(async () => {
        creatorAccount = await createTestInternalAccount({ RoleId: ROLE_ID.ADMIN })
    })

    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_stock_movement_bundle',
            'tb_stock_movement',
            'tb_qr_bundle',
            'tb_qr_batch',
            'tb_item',
            'tb_project',
            'tb_customer',
            'tb_product_master',
            'tb_upload',
            'tb_sequence'
        )
    })

    it('should stock out bundles and update item stock + movement logs', async () => {
        const { batch, bundleIds } = await setupBatchAndStockIn()

        const result = await stockOutManualUseCase.execute({ bundleIds })

        expect(result.total).toBe(2)
        expect(result.successCount).toBe(2)
        expect(result.failedCount).toBe(0)

        const { Item, QrBundle, StockMovement } = (global as any).DB_PRIMARY
        const item = await Item.findByPk(batch.ItemId)
        expect(Number(item.stockPcs)).toBe(0)

        const updatedBundles = await QrBundle.findAll({ where: { id: bundleIds } })
        for (const b of updatedBundles) {
            expect(b.status).toBe(QR_BUNDLE.STATUS.STOCK_OUT)
        }

        const movements = await StockMovement.findAll({
            where: { ItemId: batch.ItemId, movementType: STOCK_MOVEMENT.TYPE.OUT },
        })
        expect(movements.length).toBe(1)
        expect(movements[0].refType).toBe(STOCK_MOVEMENT.REF_TYPE.BATCH)
        expect(movements[0].refId).toBe(batch.id)
        expect(movements[0].CreatedByAccountId).toBe(creatorAccount.id)
    })

    it('should fail when bundle status is invalid', async () => {
        const { batch, bundleIds } = await setupBatchAndStockIn()

        const { QrBundle } = (global as any).DB_PRIMARY
        const bundle = await QrBundle.findOne({ where: { QrBatchId: batch.id } })
        await bundle.update({ status: QR_BUNDLE.STATUS.INVALID })

        const result = await stockOutManualUseCase.execute({ bundleIds: [bundle.id] })

        expect(result.total).toBe(1)
        expect(result.successCount).toBe(0)
        expect(result.failedCount).toBe(1)
        expect(result.results[0].reason).toBe('INVALID_BUNDLE_STATUS')
    })

    it('should fail when bundle not found', async () => {
        const result = await stockOutManualUseCase.execute({
            bundleIds: ['01947b99-aaa2-7890-a1b2-c3d4e5f67890'],
        })

        expect(result.total).toBe(1)
        expect(result.successCount).toBe(0)
        expect(result.failedCount).toBe(1)
        expect(result.results[0].reason).toBe('BUNDLE_NOT_FOUND')
    })

    it('should reject duplicate bundle IDs in input', async () => {
        const { bundleIds } = await setupBatchAndStockIn()

        await expect(
            stockOutManualUseCase.execute({ bundleIds: [bundleIds[0], bundleIds[0]] })
        ).rejects.toThrow()
    })

    it('should support partial success for mixed valid and invalid bundles', async () => {
        const { batch, bundleIds } = await setupBatchAndStockIn()

        const invalidId = '01947b99-aaa2-7890-a1b2-c3d4e5f60000'
        const result = await stockOutManualUseCase.execute({
            bundleIds: [bundleIds[0], invalidId],
        })

        expect(result.total).toBe(2)
        expect(result.successCount).toBe(1)
        expect(result.failedCount).toBe(1)

        const success = result.results.find((r) => r.status === 'SUCCESS')
        const failed = result.results.find((r) => r.status === 'FAILED')
        expect(success?.bundleId).toBe(bundleIds[0])
        expect(failed?.reason).toBe('BUNDLE_NOT_FOUND')

        const { QrBundle } = (global as any).DB_PRIMARY
        const updated = await QrBundle.findByPk(bundleIds[0])
        expect(updated.status).toBe(QR_BUNDLE.STATUS.STOCK_OUT)
    })

    it('should handle concurrent stock-out attempts for same bundles', async () => {
        const { batch, bundleIds } = await setupBatchAndStockIn()

        const [r1, r2] = await Promise.all([
            stockOutManualUseCase.execute({ bundleIds }),
            stockOutManualUseCase.execute({ bundleIds }),
        ])

        const totalSuccess =
            r1.results.filter((r) => r.status === 'SUCCESS').length +
            r2.results.filter((r) => r.status === 'SUCCESS').length

        expect(totalSuccess).toBe(2)

        const { Item } = (global as any).DB_PRIMARY
        const item = await Item.findByPk(batch.ItemId)
        expect(Number(item.stockPcs)).toBe(0)
    })

    it('should insert stock movement bundle details per bundle', async () => {
        const { batch, bundleIds } = await setupBatchAndStockIn()

        await stockOutManualUseCase.execute({ bundleIds })

        const { StockMovement, StockMovementBundle } = (global as any).DB_PRIMARY
        const movement = await StockMovement.findOne({
            where: { ItemId: batch.ItemId, movementType: STOCK_MOVEMENT.TYPE.OUT },
        })
        expect(movement).toBeTruthy()

        const detailCount = await StockMovementBundle.count({
            where: { StockMovementId: movement.id },
        })
        expect(detailCount).toBe(2)
    })

    it('should process bundles across multiple items', async () => {
        const first = await setupBatchAndStockIn()
        const second = await setupSecondBatchAndStockIn()

        const result = await stockOutManualUseCase.execute({
            bundleIds: [...first.bundleIds, ...second.bundleIds],
        })

        expect(result.successCount).toBe(3)

        const { StockMovement } = (global as any).DB_PRIMARY
        const movements = await StockMovement.findAll({
            where: { movementType: STOCK_MOVEMENT.TYPE.OUT },
        })
        // In this scenario each item comes from one batch, so one movement per item.
        expect(movements.length).toBe(2)
        expect(movements.every((movement: any) => /^MOV-\d{4}-\d{5,}$/.test(movement.movementCode))).toBe(true)
        expect(new Set(movements.map((movement: any) => movement.movementCode)).size).toBe(2)
    })

    it('should create separate movements per batch for the same item', async () => {
        const { batchA, batchB, bundleIdsA, bundleIdsB } = await setupTwoBatchesSameItemAndStockIn()

        const result = await stockOutManualUseCase.execute({
            bundleIds: [...bundleIdsA, ...bundleIdsB],
        })

        expect(result.successCount).toBe(bundleIdsA.length + bundleIdsB.length)

        const { StockMovement } = (global as any).DB_PRIMARY
        const movements = await StockMovement.findAll({
            where: {
                ItemId: batchA.ItemId,
                movementType: STOCK_MOVEMENT.TYPE.OUT,
            },
            order: [['refCode', 'ASC']],
        })

        // Same item, two different batches -> two movement headers.
        expect(batchA.ItemId).toBe(batchB.ItemId)
        expect(movements.length).toBe(2)
        expect(movements[0].refType).toBe(STOCK_MOVEMENT.REF_TYPE.BATCH)
        expect(movements[1].refType).toBe(STOCK_MOVEMENT.REF_TYPE.BATCH)
        expect([movements[0].refId, movements[1].refId].sort()).toEqual([batchA.id, batchB.id].sort())
    })
})
