/**
 * StockIn Integration Tests
 */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import {
    stockInUseCase as actualStockInUseCase,
    stockOutManualUseCase as actualStockOutManualUseCase,
} from '../../../../src/usecases/stockMovement'
import { cleanTablesAndReseed } from '../../../setup'
import { createTestInternalAccount, createTestQrBatch } from '../../../fixtures'
import { QR_BUNDLE, ROLE_ID, STOCK_MOVEMENT } from '../../../../src/constants/AppConstants'

let creatorAccount: { id: string }

/** Execute Stock In as the authenticated account shared by this suite. */
const stockInUseCase = {
    execute: (data: unknown) => actualStockInUseCase.execute({
        data,
        CreatedByAccountId: creatorAccount.id,
    }),
}

/** Execute Stock Out Manual as the same authenticated account. */
const stockOutManualUseCase = {
    execute: (data: unknown) => actualStockOutManualUseCase.execute({
        data,
        CreatedByAccountId: creatorAccount.id,
    }),
}

describe('StockIn', () => {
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
            'tb_product_master',
            'tb_project',
            'tb_customer',
            'tb_sequence'
        )
    })

    it('should stock in bundles and update item stock', async () => {
        const batch = await createTestQrBatch({
            bundles: [
                { index: 1, qty: 10 },
                { index: 2, qty: 5 },
            ],
        })

        const { QrBundle, Item, StockMovement } = (global as any).DB_PRIMARY
        const bundles = await QrBundle.findAll({ where: { QrBatchId: batch.id } })
        const bundleIds = bundles.map((b: any) => b.id)

        const result = await stockInUseCase.execute({ bundleIds })

        expect(result.total).toBe(2)
        expect(result.successCount).toBe(2)
        expect(result.failedCount).toBe(0)

        const item = await Item.findByPk(batch.ItemId)
        expect(Number(item.stockPcs)).toBe(15)

        const movements = await StockMovement.findAll({ where: { ItemId: batch.ItemId } })
        expect(movements.length).toBe(1)
        expect(movements[0].movementType).toBe(STOCK_MOVEMENT.TYPE.IN)
        expect(movements[0].refType).toBe(STOCK_MOVEMENT.REF_TYPE.BATCH)
        expect(Number(movements[0].qty)).toBe(15)
        expect(Number(movements[0].qtyBefore)).toBe(0)
        expect(Number(movements[0].qtyAfter)).toBe(15)
        expect(movements[0].CreatedByAccountId).toBe(creatorAccount.id)

        const updatedBundles = await QrBundle.findAll({ where: { id: bundleIds } })
        for (const b of updatedBundles) {
            expect(b.status).toBe(QR_BUNDLE.STATUS.IN_STOCK)
        }
    })

    it('should partially succeed when some bundles already in stock', async () => {
        const batch = await createTestQrBatch({
            bundles: [
                { index: 1, qty: 10 },
                { index: 2, qty: 5 },
            ],
        })

        const { QrBundle, Item } = (global as any).DB_PRIMARY
        const bundles = await QrBundle.findAll({ where: { QrBatchId: batch.id } })
        const bundleIds = bundles.map((b: any) => b.id)

        await bundles[0].update({ status: QR_BUNDLE.STATUS.IN_STOCK })

        const result = await stockInUseCase.execute({ bundleIds })

        expect(result.total).toBe(2)
        expect(result.successCount).toBe(1)
        expect(result.failedCount).toBe(1)
        expect(result.results[0].status).toBe('FAILED')
        expect(result.results[0].reason).toBe('ALREADY_IN_STOCK')

        const item = await Item.findByPk(batch.ItemId)
        expect(Number(item.stockPcs)).toBe(5)
    })

    it('should stock in bundles that were previously stocked out', async () => {
        const batch = await createTestQrBatch({
            bundles: [
                { index: 1, qty: 10 },
                { index: 2, qty: 5 },
            ],
        })

        const { QrBundle, Item, StockMovement } = (global as any).DB_PRIMARY
        const bundles = await QrBundle.findAll({ where: { QrBatchId: batch.id } })
        const bundleIds = bundles.map((b: any) => b.id)

        const initialStockIn = await stockInUseCase.execute({ bundleIds })
        expect(initialStockIn.successCount).toBe(2)
        const initialMovements = await StockMovement.findAll({ where: { ItemId: batch.ItemId } })
        expect(initialMovements.every((row: any) => /^MOV-\d{4}-\d{5,}$/.test(row.movementCode))).toBe(true)

        const stockOut = await stockOutManualUseCase.execute({ bundleIds })
        expect(stockOut.successCount).toBe(2)

        const afterStockOut = await Item.findByPk(batch.ItemId)
        expect(Number(afterStockOut.stockPcs)).toBe(0)

        const result = await stockInUseCase.execute({ bundleIds })

        expect(result.total).toBe(2)
        expect(result.successCount).toBe(2)
        expect(result.failedCount).toBe(0)

        const item = await Item.findByPk(batch.ItemId)
        expect(Number(item.stockPcs)).toBe(15)

        const updatedBundles = await QrBundle.findAll({ where: { id: bundleIds } })
        for (const b of updatedBundles) {
            expect(b.status).toBe(QR_BUNDLE.STATUS.IN_STOCK)
        }

        const movements = await StockMovement.findAll({
            where: { ItemId: batch.ItemId },
            order: [['id', 'ASC']],
        })
        expect(movements.map((movement: any) => movement.movementType)).toEqual([
            STOCK_MOVEMENT.TYPE.IN,
            STOCK_MOVEMENT.TYPE.OUT,
            STOCK_MOVEMENT.TYPE.IN,
        ])
        expect(movements.map((movement: any) => Number(movement.qtyAfter))).toEqual([15, 0, 15])
    })

    it('should return NOT_FOUND for unknown bundle ids', async () => {
        const result = await stockInUseCase.execute({
            bundleIds: ['01999999-9999-7def-8abc-999999999999'],
        })

        expect(result.total).toBe(1)
        expect(result.successCount).toBe(0)
        expect(result.failedCount).toBe(1)
        expect(result.results[0].reason).toBe('NOT_FOUND')
    })

    it('should handle concurrent stock-in attempts for same bundles', async () => {
        const batch = await createTestQrBatch({
            bundles: [
                { index: 1, qty: 10 },
                { index: 2, qty: 5 },
            ],
        })

        const { QrBundle, Item } = (global as any).DB_PRIMARY
        const bundles = await QrBundle.findAll({ where: { QrBatchId: batch.id } })
        const bundleIds = bundles.map((b: any) => b.id)

        const [r1, r2] = await Promise.all([
            stockInUseCase.execute({ bundleIds }),
            stockInUseCase.execute({ bundleIds }),
        ])

        const totalSuccess =
            r1.results.filter((r) => r.status === 'SUCCESS').length +
            r2.results.filter((r) => r.status === 'SUCCESS').length

        expect(totalSuccess).toBe(2)

        const item = await Item.findByPk(batch.ItemId)
        expect(Number(item.stockPcs)).toBe(15)
    })

    it('should reject duplicate bundleIds', async () => {
        const batch = await createTestQrBatch({
            bundles: [{ index: 1, qty: 10 }],
        })

        const { QrBundle } = (global as any).DB_PRIMARY
        const bundle = await QrBundle.findOne({ where: { QrBatchId: batch.id } })

        await expect(
            stockInUseCase.execute({ bundleIds: [bundle.id, bundle.id] })
        ).rejects.toThrow()
    })

    it('should reject when bundleIds exceed limit', async () => {
        const ids = Array.from({ length: 101 }).map((_, i) =>
            `01999999-9999-7def-8abc-${String(i).padStart(12, '0')}`
        )

        await expect(
            stockInUseCase.execute({ bundleIds: ids })
        ).rejects.toThrow()
    })

    it('should fail when bundle status is invalid', async () => {
        const batch = await createTestQrBatch({
            bundles: [{ index: 1, qty: 10 }],
        })

        const { QrBundle } = (global as any).DB_PRIMARY
        const bundle = await QrBundle.findOne({ where: { QrBatchId: batch.id } })
        await bundle.update({ status: QR_BUNDLE.STATUS.INVALID })

        const result = await stockInUseCase.execute({ bundleIds: [bundle.id] })

        expect(result.total).toBe(1)
        expect(result.successCount).toBe(0)
        expect(result.failedCount).toBe(1)
        expect(result.results[0].reason).toBe('INVALID_STATUS')
    })
})
