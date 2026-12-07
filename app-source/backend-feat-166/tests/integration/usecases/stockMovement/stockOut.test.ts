/**
 * StockOut Integration Tests
 */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import {
    stockInUseCase as actualStockInUseCase,
    stockOutUseCase as actualStockOutUseCase,
} from '../../../../src/usecases/stockMovement'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestPanelProduct,
    createTestProject,
    createTestQrBatch,
    createTestSystemSetting,
    createTestTruck,
    createTestOrder,
    assignProductsToProject,
} from '../../../fixtures'
import { QR_BUNDLE, ORDER } from '../../../../src/constants/AppConstants'

let product: { id: string }
let customer: { id: string }
let project: { id: string }
let account: { id: string }
let truck: { id: string }

/** Execute Stock In setup as the order-linked flow account. */
const stockInUseCase = {
    execute: (data: unknown) => actualStockInUseCase.execute({
        data,
        CreatedByAccountId: account.id,
    }),
}

/** Execute the deprecated Stock Out flow as the same account. */
const stockOutUseCase = {
    execute: (data: unknown) => actualStockOutUseCase.execute({
        data,
        CreatedByAccountId: account.id,
    }),
}

async function setupOrderAndBatch(params?: { quantity?: number }) {
    const quantity = params?.quantity ?? 20

    const orders = await createTestOrder(
        {
            projectId: project.id,
            accountId: account.id,
            truckId: truck.id,
            panelProductId: product.id,
        },
        {
            items: [{ ProductMasterId: product.id, lengthMm: 3000, quantity }],
        }
    )
    const orderId = orders[0].id

    const batch = await createTestQrBatch({
        ProductMasterId: product.id,
        ProjectId: project.id,
        bundles: [
            { index: 1, qty: 10 },
            { index: 2, qty: 5 },
        ],
    })

    const { Order, OrderItem, QrBundle } = (global as any).DB_PRIMARY
    await Order.update({ status: ORDER.STATUS.ORDER_CONFIRMED }, { where: { id: orderId } })

    const orderItem = await OrderItem.findOne({
        where: { OrderId: orderId, ProductMasterId: product.id },
    })
    await orderItem.update({ ItemId: batch.ItemId })

    const bundles = await QrBundle.findAll({ where: { QrBatchId: batch.id } })
    const bundleIds = bundles.map((b: any) => b.id)

    await stockInUseCase.execute({ bundleIds })

    return { orderId, batch, bundleIds, product, project }
}

// Deprecated: order-linked stock-out flow (kept for reference only)
// Client change 2026-02-05: stock-out is manual and decoupled from orders
describe.skip('StockOut', () => {
    beforeAll(async () => {
        await cleanTablesAndReseed(
            'tb_delivery_blackout',
            'tb_system_setting',
            'tb_stock_movement_bundle',
            'tb_stock_movement',
            'tb_qr_bundle',
            'tb_qr_batch',
            'tb_item',
            'tb_notification',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_project_account',
            'tb_account',
            'tb_project',
            'tb_customer',
            'tb_truck',
            'tb_product_master',
            'tb_sequence'
        )

        await createTestSystemSetting({
            key: 'delivery.leadTimeDays',
            value: '7',
            valueType: 'INT',
            status: 'ACTIVE',
        })

        product = await createTestPanelProduct({ thicknessMm: 80 })
        customer = await createTestCustomer()
        project = await createTestProject(customer.id)
        await assignProductsToProject(project.id, [product.id])
        account = await createTestCustomerAccount(customer.id, { ProjectIds: [project.id] })
        truck = await createTestTruck()
    })

    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_stock_movement_bundle',
            'tb_stock_movement',
            'tb_qr_bundle',
            'tb_qr_batch',
            'tb_item',
            'tb_notification',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order'
        )
    })

    it('should stock out bundles and update item/orderItem caches', async () => {
        const { orderId, batch, bundleIds } = await setupOrderAndBatch({ quantity: 20 })

        const result = await stockOutUseCase.execute({ orderId, bundleIds })

        expect(result.total).toBe(2)
        expect(result.successCount).toBe(2)
        expect(result.failedCount).toBe(0)

        const { Item, OrderItem, QrBundle, Order } = (global as any).DB_PRIMARY
        const item = await Item.findByPk(batch.ItemId)
        expect(Number(item.stockPcs)).toBe(0)

        const orderItem = await OrderItem.findOne({ where: { OrderId: orderId, ItemId: batch.ItemId } })
        expect(Number(orderItem.qtyOut)).toBe(15)
        expect(orderItem.fulfillmentStatus).toBe('PENDING')

        const order = await Order.findByPk(orderId)
        expect(order.isFulfilled).toBe(false)

        const updatedBundles = await QrBundle.findAll({ where: { id: bundleIds } })
        for (const b of updatedBundles) {
            expect(b.status).toBe(QR_BUNDLE.STATUS.STOCK_OUT)
        }
    })

    it('should set fulfillment status and stock movement qty before/after correctly', async () => {
        const { orderId, batch, bundleIds } = await setupOrderAndBatch({ quantity: 15 })

        const result = await stockOutUseCase.execute({ orderId, bundleIds })

        expect(result.successCount).toBe(2)

        const { OrderItem, StockMovement, QrBundle, Item, Order } = (global as any).DB_PRIMARY
        const orderItem = await OrderItem.findOne({ where: { OrderId: orderId, ItemId: batch.ItemId } })
        expect(orderItem.fulfillmentStatus).toBe('FULFILLED')
        expect(Number(orderItem.qtyOut)).toBe(15)

        const movements = await StockMovement.findAll({
            where: { ItemId: batch.ItemId, movementType: 'OUT' },
        })
        expect(movements.length).toBe(1)
        expect(Number(movements[0].qtyBefore)).toBe(15)
        expect(Number(movements[0].qtyAfter)).toBe(0)
        expect(movements[0].CreatedByAccountId).toBe(account.id)

        const item = await Item.findByPk(batch.ItemId)
        expect(Number(item.stockPcs)).toBe(0)

        const order = await Order.findByPk(orderId)
        expect(order.isFulfilled).toBe(true)

        const updatedBundles = await QrBundle.findAll({ where: { id: bundleIds } })
        for (const b of updatedBundles) {
            expect(b.status).toBe(QR_BUNDLE.STATUS.STOCK_OUT)
        }
    })

    it('should fail when order status is not order_confirmed', async () => {
        const { orderId, bundleIds } = await setupOrderAndBatch({ quantity: 20 })

        const { Order } = (global as any).DB_PRIMARY
        await Order.update({ status: ORDER.STATUS.ORDER_CREATED }, { where: { id: orderId } })

        const result = await stockOutUseCase.execute({ orderId, bundleIds })

        expect(result.total).toBe(2)
        expect(result.successCount).toBe(0)
        expect(result.failedCount).toBe(2)
        expect(result.results[0].reason).toBe('ORDER_NOT_ALLOWED')
    })

    it('should fail when qty exceeds order item quantity', async () => {
        const { orderId, bundleIds } = await setupOrderAndBatch({ quantity: 5 })

        const result = await stockOutUseCase.execute({ orderId, bundleIds })

        expect(result.total).toBe(2)
        expect(result.successCount).toBe(0)
        expect(result.failedCount).toBe(2)
        expect(result.results[0].reason).toBe('QTY_EXCEEDED')
    })

    it('should fail when item is not in order', async () => {
        const { orderId, project } = await setupOrderAndBatch({ quantity: 20 })

        const product = await createTestPanelProduct({ panelType: 'X1', thicknessMm: 80 })
        const batch = await createTestQrBatch({
            ProductMasterId: product.id,
            ProjectId: project.id,
            bundles: [{ index: 1, qty: 10 }],
        })

        const { QrBundle } = (global as any).DB_PRIMARY
        const bundles = await QrBundle.findAll({ where: { QrBatchId: batch.id } })
        const bundleIds = bundles.map((b: any) => b.id)
        await stockInUseCase.execute({ bundleIds })

        const result = await stockOutUseCase.execute({ orderId, bundleIds })

        expect(result.total).toBe(1)
        expect(result.successCount).toBe(0)
        expect(result.failedCount).toBe(1)
        expect(result.results[0].reason).toBe('ITEM_NOT_IN_ORDER')
    })

    it('should fail when bundle status is invalid', async () => {
        const { orderId, batch } = await setupOrderAndBatch({ quantity: 20 })

        const { QrBundle } = (global as any).DB_PRIMARY
        const bundle = await QrBundle.findOne({ where: { QrBatchId: batch.id } })
        await bundle.update({ status: QR_BUNDLE.STATUS.INVALID })

        const result = await stockOutUseCase.execute({ orderId, bundleIds: [bundle.id] })

        expect(result.total).toBe(1)
        expect(result.successCount).toBe(0)
        expect(result.failedCount).toBe(1)
        expect(result.results[0].reason).toBe('INVALID_BUNDLE_STATUS')
    })

    it('should handle concurrent stock-out attempts for same bundles', async () => {
        const { orderId, batch, bundleIds } = await setupOrderAndBatch({ quantity: 15 })

        const [r1, r2] = await Promise.all([
            stockOutUseCase.execute({ orderId, bundleIds }),
            stockOutUseCase.execute({ orderId, bundleIds }),
        ])

        const totalSuccess =
            r1.results.filter((r) => r.status === 'SUCCESS').length +
            r2.results.filter((r) => r.status === 'SUCCESS').length

        expect(totalSuccess).toBe(2)

        const { OrderItem, Item, StockMovement } = (global as any).DB_PRIMARY
        const orderItem = await OrderItem.findOne({ where: { OrderId: orderId, ItemId: batch.ItemId } })
        expect(Number(orderItem.qtyOut)).toBe(15)

        const item = await Item.findByPk(batch.ItemId)
        expect(Number(item.stockPcs)).toBe(0)
        const movements = await StockMovement.findAll({ where: { ItemId: batch.ItemId, movementType: 'OUT' } })
        expect(movements).toHaveLength(1)
        expect(movements[0].movementCode).toMatch(/^MOV-\d{4}-\d{5,}$/)
    })
})
