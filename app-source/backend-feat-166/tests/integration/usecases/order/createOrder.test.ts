/**
 * CreateOrder Integration Tests
 * Tests for creating orders with full flow validation
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { trackBackgroundEffects } from '../../../mocks/TrackBackgroundEffects'
import { ORDER_EMAIL_EVENT, sendOrderEmailEventUseCase } from '../../../../src/usecases/orderEmail'
import { createOrderUseCase } from '../../../../src/usecases/order/CreateOrderUseCase'
import { planOrderBsoConfirmAllocation } from '../../../../src/usecases/order/helpers/OrderBsoConfirmAllocationPlanner'
import * as bsoAvailability from '../../../../src/usecases/order/helpers/OrderBsoAvailabilityHelper'
import { cleanTablesAndReseed } from '../../../setup'
import { ITEM } from '../../../../src/constants/AppConstants'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestProject,
    createTestPanelProduct,
    createTestAccessoryProduct,
    createTestTruck,
    assignProductsToProject,
    enableSelfCollectionForProjectProducts,
    createTestSystemSetting,
    ensureProjectBsoMappingsForOrderItems,
    clearOrderTestState,
    ROLE_ID,
} from '../../../fixtures'
import { ORDER } from '../../../../src/constants/AppConstants'

describe('CreateOrder', () => {
    // Shared test data
    let customer: { id: string }
    let account: { id: string }
    let internalAccount: { id: string }
    let approver: { id: string }
    let project: { id: string }
    let truck: { id: string }
    let panelProduct: { id: string; code: string }
    let accessoryProduct: { id: string; code: string }
    type OrderItemInput = { ProductMasterId: string; lengthMm?: number; quantity: number; displayOrder: number }
    type OrderInput = ReturnType<typeof validOrderData>

    const getDb = () => (global as any).DB_PRIMARY
    let emailSpy: ReturnType<typeof vi.spyOn>
    let effects: ReturnType<typeof trackBackgroundEffects>
    beforeEach(async () => {
        await clearOrderTestState([project.id])
        // Email wiring has its own suite; keep this persistence suite free of background DB reads.
        emailSpy = vi.spyOn(sendOrderEmailEventUseCase, 'execute').mockResolvedValue({
            eventType: ORDER_EMAIL_EVENT.ORDER_CREATED, orderId: 1, recipientCount: 1,
            templateKey: 'orderCreated', skipped: false,
        })
    })
    afterEach(async () => {
        try { await effects?.drain() } finally { emailSpy?.mockRestore() }
    })
    afterAll(() => effects?.restore())

    beforeAll(async () => {
        effects = trackBackgroundEffects()
        // Clean tables and seed shared baseline once
        await cleanTablesAndReseed(
            'tb_order_replacement_claim_item_photo',
            'tb_order_replacement_claim_item',
            'tb_order_replacement_claim',
            'tb_order_change_log',
            'tb_bc_so_staging_entry_logs',
            'tb_bc_integration_outbox',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_notification',
            'tb_system_setting',
            'tb_project_allowed_product',
            'tb_project_account',
            'tb_account',
            'tb_project',
            'tb_customer',
            'tb_truck',
            'tb_product_master',
            'tb_sequence'
        )

        // Create base test data (order matters!)
        await createTestSystemSetting({
            key: 'delivery.leadTimeDays',
            value: '7',
            valueType: 'INT',
            status: 'ACTIVE',
        })

        customer = await createTestCustomer()
        project = await createTestProject(customer.id)
        account = await createTestCustomerAccount(customer.id, {
            email: `customer-creator-${Math.random().toString(36).slice(2, 10)}@example.com`,
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project.id], // Account must be assigned to project
        })
        approver = await createTestCustomerAccount(customer.id, {
            email: `customer-approver-${Math.random().toString(36).slice(2, 10)}@example.com`,
            RoleId: ROLE_ID.CUSTOMER_APPROVER,
            ProjectIds: [project.id],
        })
        internalAccount = await createTestInternalAccount({
            email: `internal-creator-${Math.random().toString(36).slice(2, 10)}@example.com`,
            RoleId: ROLE_ID.ADMIN,
        })
        truck = await createTestTruck({
            maxLoadTon: 10,
            belowToleranceTon: 1.5,
            aboveToleranceTon: 2,
        })
        panelProduct = await createTestPanelProduct({ dryWeightPerM2: 44.2, widthMm: 600 })
        accessoryProduct = await createTestAccessoryProduct({ unitWeightKg: 0.5 })

        // Assign products to project
        await assignProductsToProject(project.id, [panelProduct.id, accessoryProduct.id])
        await enableSelfCollectionForProjectProducts(project.id, [accessoryProduct.id])
        await ensureProjectBsoMappingsForOrderItems(project.id, [
            { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 1, displayOrder: 1 },
            { ProductMasterId: panelProduct.id, lengthMm: 6000, quantity: 1, displayOrder: 2 },
            { ProductMasterId: accessoryProduct.id, quantity: 1, displayOrder: 3 },
        ])
    })

    // Valid order data factory
    const validOrderData = (): {
        fulfillmentMethod: 'DELIVERY' | 'SELF_COLLECTION'
        TruckId?: string | null
        truckCount?: number | null
        lorryCrane: boolean | null
        deliveryStartDate: string
        deliveryEndDate: string
        shippingName: string | null
        shippingCompany: string | null
        shippingPhone: string | null
        shippingAddress: string | null
        postalCode: string | null
        shippingOtherDetails?: string | null
        customerPoBase?: string | null
        orderCreationMode?: 'COMBINE' | 'REPEAT' | 'SPLIT'
        deliveryPeriod?: 'DAY' | 'WEEK' | 'MONTH' | null
        items: Array<{ ProductMasterId: string; lengthMm?: number; quantity: number; displayOrder: number }>
    } => ({
        fulfillmentMethod: ORDER.FULFILLMENT_METHOD.DELIVERY,
        TruckId: truck.id,
        truckCount: 1,
        lorryCrane: false,
        deliveryStartDate: '2026-01-26', // 7 days from mock date
        deliveryEndDate: '2026-01-30',
        shippingName: 'John Doe',
        shippingCompany: 'Test Company',
        shippingPhone: '08123456789',
        shippingAddress: 'Jl. Test No. 123',
        postalCode: '12345',
        items: [
            { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 5, displayOrder: 1 },
        ],
    })

    const toSelfCollectionData = (
        data: OrderInput,
        items: OrderItemInput[]
    ): OrderInput => ({
        ...data,
        fulfillmentMethod: ORDER.FULFILLMENT_METHOD.SELF_COLLECTION,
        TruckId: null,
        truckCount: null,
        lorryCrane: null,
        shippingName: null,
        shippingCompany: null,
        shippingPhone: null,
        shippingAddress: null,
        postalCode: null,
        shippingOtherDetails: null,
        items,
    })

    // ============================================
    // HAPPY PATH
    // ============================================
    describe('Load and period metadata', () => {
        it('rejects a period/date mismatch before persisting any order', async () => {
            await expect(createOrderUseCase.execute({
                projectId: project.id, CreatedByAccountId: account.id, actorRole: 'Customer Creator',
                data: { ...validOrderData(), orderCreationMode: 'REPEAT', truckCount: 3, deliveryPeriod: 'DAY' },
            })).rejects.toMatchObject({
                num: 422, errors: expect.arrayContaining([expect.objectContaining({ path: 'deliveryEndDate' })]),
            })
            expect(await getDb().Order.count()).toBe(0)
        })

        it.each([false, true])('persists Repeat totals once (internal=%s)', async (internal) => {
            const result = await createOrderUseCase.execute({
                projectId: project.id,
                CreatedByAccountId: internal ? internalAccount.id : account.id,
                actorRole: internal ? 'Admin' : 'Customer Creator',
                autoApproveCustomerApproval: internal,
                data: {
                    ...validOrderData(), orderCreationMode: 'REPEAT', truckCount: 3,
                    deliveryPeriod: 'WEEK', deliveryEndDate: '2026-02-01',
                    items: [
                        { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 15, displayOrder: 1 },
                        { ProductMasterId: accessoryProduct.id, quantity: 30, displayOrder: 2 },
                    ],
                },
            })
            expect(result.orders).toHaveLength(1)
            const { Order, OrderItem } = getDb()
            const saved = await Order.findByPk(result.orders[0].id)
            expect(saved.orderCreationMode).toBe('REPEAT')
            expect(saved.deliveryPeriod).toBe('WEEK')
            expect(saved.truckCount).toBe(3)
            expect(saved.status).toBe(internal ? ORDER.STATUS.ORDER_SENT : ORDER.STATUS.ORDER_CREATED)
            expect(Number(saved.totalWeightKg)).toBeCloseTo(1208.4, 2)
            const items = await OrderItem.findAll({ where: { OrderId: saved.id }, order: [['displayOrder', 'ASC']] })
            expect(items.map((item: any) => Number(item.quantity))).toEqual([15, 30])
            expect(await Order.count()).toBe(1)
        })

        it.each([undefined, null])('persists default Individual and legacy period %s', async (deliveryPeriod) => {
            const result = await createOrderUseCase.execute({
                projectId: project.id, CreatedByAccountId: account.id, actorRole: 'Customer Creator',
                data: { ...validOrderData(), deliveryPeriod },
            })
            const saved = await getDb().Order.findByPk(result.orders[0].id)
            expect(saved.orderCreationMode).toBe('COMBINE')
            expect(saved.deliveryPeriod).toBeNull()
        })

        it.each(['COMBINE', 'REPEAT'])('accepts exact aggregate upper capacity for %s and rejects excess', async (orderCreationMode) => {
            const data = {
                ...validOrderData(), orderCreationMode, truckCount: 3,
                deliveryPeriod: 'DAY', deliveryEndDate: '2026-01-26',
                items: [{ ProductMasterId: accessoryProduct.id, quantity: 72000, displayOrder: 1 }],
            }
            const result = await createOrderUseCase.execute({
                projectId: project.id, CreatedByAccountId: account.id, actorRole: 'Customer Creator', data,
            })
            expect(result.orders).toHaveLength(1)
            const saved = await getDb().Order.findByPk(result.orders[0].id)
            expect(Number(saved.totalWeightKg)).toBe(36000)
            await expect(createOrderUseCase.execute({
                projectId: project.id, CreatedByAccountId: account.id, actorRole: 'Customer Creator',
                data: { ...data, items: [{ ...data.items[0], quantity: 72001 }] },
            })).rejects.toMatchObject({ num: 400 })
            expect(await getDb().Order.count()).toBe(1)
        })

        it('normalizes a stale valid period to null on Self Collection create', async () => {
            const result = await createOrderUseCase.execute({
                projectId: project.id, CreatedByAccountId: account.id, actorRole: 'Customer Creator',
                data: {
                    ...toSelfCollectionData(validOrderData(), [
                        { ProductMasterId: accessoryProduct.id, quantity: 8, displayOrder: 1 },
                    ]), deliveryPeriod: 'MONTH',
                },
            })
            const saved = await getDb().Order.findByPk(result.orders[0].id)
            expect(saved.orderCreationMode).toBeNull()
            expect(saved.deliveryPeriod).toBeNull()
            expect(saved.truckCount).toBeNull()
        })
    })

    describe('Truck split and PO persistence', () => {
        it('enforces unique non-null suffixes while allowing nullable legacy suffixes', async () => {
            const result = await createOrderUseCase.execute({
                projectId: project.id, CreatedByAccountId: account.id, actorRole: 'Customer Creator',
                data: { ...validOrderData(), truckCount: 2, orderCreationMode: 'SPLIT' },
            })
            const { Order } = getDb()
            const first = await Order.findByPk(result.orders[0].id)
            await expect(Order.update({ customerPoSuffix: first.customerPoSuffix }, {
                where: { id: result.orders[1].id },
            })).rejects.toMatchObject({ name: 'SequelizeUniqueConstraintError' })
            const second = await Order.findByPk(result.orders[1].id)
            expect(second.customerPoSuffix).not.toBe(first.customerPoSuffix)
            await Order.update({ customerPoSuffix: null }, { where: { id: result.orders.map(order => order.id) } })
            expect(await Order.count({ where: { id: result.orders.map(order => order.id), customerPoSuffix: null } })).toBe(2)
        })

        it('copies full quantities into independent orders with distinct final POs', async () => {
            const data = validOrderData()
            data.truckCount = 5
            data.orderCreationMode = 'SPLIT'
            data.deliveryPeriod = 'WEEK'
            data.deliveryEndDate = '2026-02-01'
            data.customerPoBase = 'POXYZ'
            data.items.push({ ProductMasterId: accessoryProduct.id, quantity: 10, displayOrder: 2 })
            const result = await createOrderUseCase.execute({
                projectId: project.id, CreatedByAccountId: account.id, actorRole: 'Customer Creator', data,
            })
            expect(result.orders).toHaveLength(5)
            const { Order, OrderItem, OrderStatusLog, Notification } = getDb()
            const ids = result.orders.map(order => order.id)
            const headers = await Order.findAll({ where: { id: ids } })
            expect(new Set(headers.map((order: any) => order.customerPoNumber)).size).toBe(5)
            for (const header of headers) {
                expect(header.truckCount).toBe(1)
                expect(header.orderCreationMode).toBe('SPLIT')
                expect(header.deliveryPeriod).toBe('WEEK')
                expect(header.customerPoBase).toBe('POXYZ')
                expect(header.customerPoSuffix).toBe(`DID${Number(header.id).toString(36).toUpperCase().padStart(6, '0')}`)
                expect(header.customerPoNumber).toBe(`POXYZ-${header.customerPoSuffix}`)
            }
            const items = await OrderItem.findAll({ where: { OrderId: ids } })
            expect(items).toHaveLength(10)
            expect(items.every((item: { qtyProductionPlanned: number }) => item.qtyProductionPlanned === 0)).toBe(true)
            expect(new Set(items.map((item: any) => item.id)).size).toBe(10)
            expect(items.filter((item: any) => item.category === 'PANEL').every((item: any) => Number(item.quantity) === 5)).toBe(true)
            expect(items.filter((item: any) => item.category === 'ACCESSORY').every((item: any) => Number(item.quantity) === 10)).toBe(true)
            expect(await OrderStatusLog.count({ where: { OrderId: ids } })).toBe(5)
            await effects.drain()
            expect(await Notification.count({ where: { RefId: ids.map(String), type: 'ORDER_CREATED' } })).toBe(5)
        })

        it('supports 20 split orders and a 25-character base', async () => {
            const items = Array.from({ length: 50 }, (_, index) => ({
                ProductMasterId: panelProduct.id, lengthMm: 1000 + index * 100, quantity: 1, displayOrder: index + 1,
            }))
            const result = await createOrderUseCase.execute({
                projectId: project.id, CreatedByAccountId: account.id, actorRole: 'Customer Creator',
                data: { ...validOrderData(), truckCount: 20, orderCreationMode: 'SPLIT', customerPoBase: 'A'.repeat(25), items },
            })
            expect(result.orders).toHaveLength(20)
            const headers = await getDb().Order.findAll({ where: { id: result.orders.map(order => order.id) } })
            expect(headers.every((header: any) => header.customerPoNumber.length === 35)).toBe(true)
            expect(await getDb().OrderItem.count({ where: { OrderId: result.orders.map(order => order.id) } })).toBe(1000)
        })

        it.each([
            { stage: 'items', mode: 'SPLIT' },
            { stage: 'statusLogs', mode: 'SPLIT' },
            { stage: 'po', mode: 'SPLIT' },
            { stage: 'items', mode: 'REPEAT' },
        ])('rolls back $mode headers/items/logs on $stage failure', async ({ stage, mode }) => {
            const { Order, OrderItem, OrderStatusLog, sequelize } = getDb()
            const before = await Promise.all([Order.count(), OrderItem.count(), OrderStatusLog.count()])
            const originalQuery = sequelize.query.bind(sequelize)
            const spy = stage === 'po'
                ? vi.spyOn(sequelize, 'query').mockImplementation((sql: any, options: any) => {
                    if (typeof sql === 'string' && sql.includes('UPDATE tb_order SET customerPoSuffix')) {
                        return Promise.reject(new Error('Injected batch persistence failure'))
                    }
                    return originalQuery(sql, options)
                })
                : vi.spyOn(stage === 'items' ? OrderItem : OrderStatusLog, 'bulkCreate')
                    .mockRejectedValueOnce(new Error('Injected batch persistence failure'))
            try {
                await expect(createOrderUseCase.execute({
                    projectId: project.id, CreatedByAccountId: account.id, actorRole: 'Customer Creator',
                    data: {
                        ...validOrderData(), truckCount: 5, orderCreationMode: mode,
                        deliveryPeriod: 'WEEK', deliveryEndDate: '2026-02-01', customerPoBase: 'ROLLBACK',
                    },
                })).rejects.toThrow('Injected batch persistence failure')
            } finally { spy.mockRestore() }
            expect(await Promise.all([Order.count(), OrderItem.count(), OrderStatusLog.count()])).toEqual(before)
        })

        it('allocates unique codes and final POs for concurrent split requests', async () => {
            const results = await Promise.all(Array.from({ length: 2 }, () => createOrderUseCase.execute({
                projectId: project.id, CreatedByAccountId: account.id, actorRole: 'Customer Creator',
                data: { ...validOrderData(), truckCount: 3, orderCreationMode: 'SPLIT', customerPoBase: 'CONCURRENT' },
            })))
            const orders = results.flatMap(result => result.orders)
            expect(new Set(orders.map(order => order.orderCode)).size).toBe(6)
            const headers = await getDb().Order.findAll({ where: { id: orders.map(order => order.id) } })
            expect(new Set(headers.map((header: any) => header.customerPoNumber)).size).toBe(6)
        })

        it('rolls back inserted headers when the ID-to-suffix capacity check fails', async () => {
            const { Order } = getDb()
            const count = await Order.count()
            const originalFindAll = Order.findAll.bind(Order)
            const spy = vi.spyOn(Order, 'findAll').mockImplementation(async (options: any) => {
                const rows = await originalFindAll(options)
                if (options?.transaction && options?.attributes?.join(',') === 'id,orderCode') {
                    rows[0].setDataValue('id', ORDER.CUSTOMER_PO.MAX_ORDER_ID + 1)
                }
                return rows
            })
            try {
                await expect(createOrderUseCase.execute({
                    projectId: project.id, CreatedByAccountId: account.id, actorRole: 'Customer Creator',
                    data: { ...validOrderData(), truckCount: 3, orderCreationMode: 'SPLIT' },
                })).rejects.toMatchObject({ num: 500 })
            } finally { spy.mockRestore() }
            expect(await Order.count()).toBe(count)
        })

        it('rejects a split load exceeding one truck but accepts aggregate combine capacity', async () => {
            const data = { ...validOrderData(), truckCount: 2, items: [{
                ProductMasterId: accessoryProduct.id, quantity: 30000, displayOrder: 1,
            }] }
            await expect(createOrderUseCase.execute({
                projectId: project.id, CreatedByAccountId: account.id, actorRole: 'Customer Creator',
                data: { ...data, orderCreationMode: 'SPLIT' },
            })).rejects.toMatchObject({ num: 400 })
            await expect(createOrderUseCase.execute({
                projectId: project.id, CreatedByAccountId: account.id, actorRole: 'Customer Creator', data,
            })).resolves.toMatchObject({ orders: [expect.objectContaining({ id: expect.any(Number) })] })
        })
    })

    describe('Happy Path', () => {
        // Confirming a PANEL order materialises a local Item, so an order line
        // length past the 4-digit item code slot has to be refused up front.
        it('should reject a PANEL item length above the item code ceiling', async () => {
            const data = validOrderData()
            data.items[0].lengthMm = ITEM.MAX_PANEL_LENGTH_MM + 1

            await expect(
                createOrderUseCase.execute({
                    projectId: project.id,
                    CreatedByAccountId: account.id,
                    actorRole: 'Customer Creator',
                    data,
                })
            ).rejects.toThrow()
        })

        it('should create order with PANEL items successfully', async () => {
            const result = await createOrderUseCase.execute({
                projectId: project.id,
                CreatedByAccountId: account.id,
                actorRole: 'Customer Creator',
                data: validOrderData(),
            })

            expect(result.orders.length).toBe(1)
            expect(result.orders[0].id).toBeDefined()
            expect(result.orders[0].orderCode).toMatch(new RegExp(`^${project.code}/2026/01/\\d{6}$`))

            // Verify order in DB
            const { Order, OrderItem, OrderStatusLog } = getDb()
            const order = await Order.findByPk(result.orders[0].id)
            expect(order.status).toBe('order_created')
            expect(order.isFulfilled).toBe(true)
            expect(Number(order.totalWeightKg)).toBeGreaterThan(0)

            // Verify items created
            const items = await OrderItem.findAll({ where: { OrderId: result.orders[0].id } })
            expect(items.length).toBe(1)
            expect(items[0].snapProductCode).toBe(panelProduct.code)
            expect(Number(items[0].qtyOut)).toBe(Number(items[0].quantity))
            expect(items[0].fulfillmentStatus).toBe(ORDER.ORDER_ITEM_STATUS.FULFILLED)

            // Verify status log created
            const logs = await OrderStatusLog.findAll({ where: { OrderId: result.orders[0].id } })
            expect(logs.length).toBe(1)
            expect(logs[0].toStatus).toBe('order_created')

            // Verify notification for customer approver
            const { Notification } = getDb()
            await effects.drain()
            const notifications = await Notification.findAll({
                where: { RefId: String(result.orders[0].id), type: 'ORDER_CREATED' },
            })
            expect(notifications.length).toBe(1)
            expect(notifications[0].UserId).toBe(approver.id)
            expect(notifications[0].ref).toBe('order')
        })

        it('should auto-approve customer approval when order is created by internal account', async () => {
            const result = await createOrderUseCase.execute({
                projectId: project.id,
                CreatedByAccountId: internalAccount.id,
                actorRole: 'Sales Admin',
                data: validOrderData(),
                autoApproveCustomerApproval: true,
            })

            const { Order, Notification, OrderStatusLog } = getDb()
            const order = await Order.findByPk(result.orders[0].id)
            expect(order.CreatedByAccountId).toBe(internalAccount.id)
            expect(order.status).toBe(ORDER.STATUS.ORDER_SENT)

            const customerApprovalNotifications = await Notification.findAll({
                where: { RefId: String(result.orders[0].id), type: 'ORDER_CREATED' },
            })
            expect(customerApprovalNotifications.length).toBe(0)

            await effects.drain()
            const adminReviewNotifications = await Notification.findAll({
                where: { RefId: String(result.orders[0].id), type: 'ORDER_SENT' },
            })
            expect(adminReviewNotifications.length).toBeGreaterThan(0)

            const logs = await OrderStatusLog.findAll({
                where: { OrderId: result.orders[0].id },
                order: [['createdAt', 'ASC'], ['id', 'ASC']],
            })
            expect(logs.length).toBe(2)
            expect(logs[0].fromStatus).toBeNull()
            expect(logs[0].toStatus).toBe(ORDER.STATUS.ORDER_CREATED)
            expect(logs[1].fromStatus).toBe(ORDER.STATUS.ORDER_CREATED)
            expect(logs[1].toStatus).toBe(ORDER.STATUS.ORDER_SENT)
            expect(logs.every((log: any) => log.ActionByAccountId === internalAccount.id)).toBe(true)
        })

        it('should create single order and store truckCount when truckCount > 1', async () => {
            const data = validOrderData()
            data.truckCount = 3

            const result = await createOrderUseCase.execute({
                projectId: project.id,
                CreatedByAccountId: account.id,
                actorRole: 'Customer Creator',
                data,
            })

            expect(result.orders.length).toBe(1)

            const { Order, OrderItem, OrderStatusLog, Notification } = getDb()
            const orderId = result.orders[0].id
            const order = await Order.findByPk(orderId)
            expect(order).toBeDefined()
            expect(order.truckCount).toBe(3)

            const items = await OrderItem.findAll({ where: { OrderId: orderId } })
            expect(items.length).toBe(1)

            const logs = await OrderStatusLog.findAll({ where: { OrderId: orderId } })
            expect(logs.length).toBe(1)

            await effects.drain()
            const notifications = await Notification.findAll({
                where: { RefId: String(orderId), type: 'ORDER_CREATED' },
            })
            expect(notifications.length).toBe(1)
            expect(notifications.every((n: any) => n.UserId === approver.id)).toBe(true)
        })

        it('should create DELIVERY order when shippingPhone is null', async () => {
            const data = validOrderData()
            data.shippingPhone = null

            const result = await createOrderUseCase.execute({
                projectId: project.id,
                CreatedByAccountId: account.id,
                actorRole: 'Customer Creator',
                data,
            })

            const { Order } = getDb()
            const order = await Order.findByPk(result.orders[0].id)
            expect(order.fulfillmentMethod).toBe(ORDER.FULFILLMENT_METHOD.DELIVERY)
            expect(order.shippingPhone).toBeNull()
        })

        it('should create order with PANEL + ACCESSORY items', async () => {
            const data = validOrderData()
            data.items.push({ ProductMasterId: accessoryProduct.id, quantity: 10, displayOrder: 2 })

            const result = await createOrderUseCase.execute({
                projectId: project.id,
                CreatedByAccountId: account.id,
                actorRole: 'Customer Creator',
                data,
            })

            const { OrderItem } = getDb()
            const items = await OrderItem.findAll({ where: { OrderId: result.orders[0].id } })
            expect(items.length).toBe(2)
        })

        it('should allow order with ACCESSORY-only items', async () => {
            const data = validOrderData()
            data.items = [{ ProductMasterId: accessoryProduct.id, quantity: 10, displayOrder: 1 }]

            const result = await createOrderUseCase.execute({
                projectId: project.id,
                CreatedByAccountId: account.id,
                actorRole: 'Customer Creator',
                data,
            })

            const { OrderItem } = getDb()
            const items = await OrderItem.findAll({ where: { OrderId: result.orders[0].id } })
            expect(items.length).toBe(1)
            expect(items[0].category).toBe('ACCESSORY')
        })

        it('should correctly calculate and store total weight', async () => {
            // Panel: 44.2 kg/m² × 0.6m × 3m × 5 = 397.8 kg
            const result = await createOrderUseCase.execute({
                projectId: project.id,
                CreatedByAccountId: account.id,
                actorRole: 'Customer Creator',
                data: validOrderData(),
            })

            const { Order } = getDb()
            const order = await Order.findByPk(result.orders[0].id)
            expect(Number(order.totalWeightKg)).toBe(397.8)
        })

        it('should snapshot truck tolerance fields into order', async () => {
            const result = await createOrderUseCase.execute({
                projectId: project.id,
                CreatedByAccountId: account.id,
                actorRole: 'Customer Creator',
                data: validOrderData(),
            })

            const { Order } = getDb()
            const order = await Order.findByPk(result.orders[0].id)
            expect(order.truckSize).toBe('MEDIUM')
            expect(Number(order.truckMaxLoadTon)).toBe(10)
            expect(Number(order.truckBelowToleranceTon)).toBe(1.5)
            expect(Number(order.truckAboveToleranceTon)).toBe(2)
        })

        it('should allow total weight up to truck upper tolerance bound', async () => {
            const data = validOrderData()
            // 44.2 × 0.6 × 6 × 45 = 7,160.4 kg <= 12,000 kg (10 + 2 ton)
            data.items = [{ ProductMasterId: panelProduct.id, lengthMm: 6000, quantity: 45, displayOrder: 1 }]

            await expect(
                createOrderUseCase.execute({
                    projectId: project.id,
                    CreatedByAccountId: account.id,
                    actorRole: 'Customer Creator',
                    data,
                })
            ).resolves.toBeDefined()
        })

        it('should allow weight that fits the aggregate capacity of multiple trucks', async () => {
            const data = validOrderData()
            data.truckCount = 2
            // 44.2 * 0.6 * 6 * 100 = 15,912 kg; above one truck but within 24,000 kg for two trucks.
            data.items = [{ ProductMasterId: panelProduct.id, lengthMm: 6000, quantity: 100, displayOrder: 1 }]

            await expect(
                createOrderUseCase.execute({
                    projectId: project.id,
                    CreatedByAccountId: account.id,
                    actorRole: 'Customer Creator',
                    data,
                })
            ).resolves.toBeDefined()
        })
    })

    // ============================================
    // SELF_COLLECTION RULES
    // ============================================
    describe('SELF_COLLECTION Rules', () => {
        it('should create SELF_COLLECTION order and clear truck + shipping fields', async () => {
            const data = toSelfCollectionData(validOrderData(), [
                { ProductMasterId: accessoryProduct.id, quantity: 8, displayOrder: 1 },
            ])

            const result = await createOrderUseCase.execute({
                projectId: project.id,
                CreatedByAccountId: account.id,
                actorRole: 'Customer Creator',
                data,
            })

            const { Order } = (global as any).DB_PRIMARY
            const order = await Order.findByPk(result.orders[0].id)
            expect(order.fulfillmentMethod).toBe(ORDER.FULFILLMENT_METHOD.SELF_COLLECTION)
            expect(order.TruckId).toBeNull()
            expect(order.truckCount).toBeNull()
            expect(order.truckSize).toBeNull()
            expect(order.truckMaxLoadTon).toBeNull()
            expect(order.truckBelowToleranceTon).toBeNull()
            expect(order.truckAboveToleranceTon).toBeNull()
            expect(order.lorryCrane).toBeNull()
            expect(order.shippingName).toBeNull()
            expect(order.shippingCompany).toBeNull()
            expect(order.shippingPhone).toBeNull()
            expect(order.shippingAddress).toBeNull()
            expect(order.postalCode).toBeNull()
            expect(order.shippingOtherDetails).toBeNull()
        })

        it('should allow SELF_COLLECTION when PANEL item is eligible', async () => {
            await enableSelfCollectionForProjectProducts(project.id, [panelProduct.id])

            const data = toSelfCollectionData(validOrderData(), [
                { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 2, displayOrder: 1 },
            ])

            const result = await createOrderUseCase.execute({
                projectId: project.id,
                CreatedByAccountId: account.id,
                actorRole: 'Customer Creator',
                data,
            })

            const { Order } = (global as any).DB_PRIMARY
            const order = await Order.findByPk(result.orders[0].id)
            expect(order.fulfillmentMethod).toBe(ORDER.FULFILLMENT_METHOD.SELF_COLLECTION)
        })

        it.each([
            {
                name: 'product is not allowed for project',
                createProduct: () => createTestAccessoryProduct({ unitWeightKg: 0.7 }),
                beforeUse: async (_productId: string) => {},
            },
            {
                name: 'product is allowed but self collection is disabled',
                createProduct: () => createTestAccessoryProduct({ unitWeightKg: 0.8 }),
                beforeUse: async (productId: string) => {
                    await assignProductsToProject(project.id, [productId])
                },
            },
        ])('should throw when SELF_COLLECTION uses accessory and $name', async ({ createProduct, beforeUse }) => {
            const product = await createProduct()
            await beforeUse(product.id)

            const data = toSelfCollectionData(validOrderData(), [
                { ProductMasterId: product.id, quantity: 4, displayOrder: 1 },
            ])

            await expect(
                createOrderUseCase.execute({
                    projectId: project.id,
                    CreatedByAccountId: account.id,
                    actorRole: 'Customer Creator',
                    data,
                })
            ).rejects.toThrow()
        })
    })

    // ============================================
    // VALIDATION ERRORS
    // ============================================
    describe('Validation Errors', () => {
        it('should throw when project not found', async () => {
            await expect(
                createOrderUseCase.execute({
                    projectId: '00000000-0000-0000-0000-000000000000',
                    CreatedByAccountId: account.id,
                    actorRole: 'Customer Creator',
                    data: validOrderData(),
                })
            ).rejects.toThrow()
        })

        it('should throw when truck not found', async () => {
            const data = validOrderData()
            data.TruckId = '00000000-0000-0000-0000-000000000000'

            await expect(
                createOrderUseCase.execute({
                    projectId: project.id,
                    CreatedByAccountId: account.id,
                    actorRole: 'Customer Creator',
                    data,
                })
            ).rejects.toThrow()
        })

        it.each([
            { label: 'omitted', value: undefined },
            { label: 'null', value: null },
        ])('should throw when DELIVERY truckCount is $label', async ({ value }) => {
            const data = validOrderData()
            if (value === undefined) {
                delete data.truckCount
            } else {
                data.truckCount = value
            }

            await expect(
                createOrderUseCase.execute({
                    projectId: project.id,
                    CreatedByAccountId: account.id,
                    actorRole: 'Customer Creator',
                    data,
                })
            ).rejects.toThrow()
        })

        it('should throw when product not allowed for project', async () => {
            // Create product with unique dimensions (not assigned to project)
            const notAllowedProduct = await createTestPanelProduct({
                name: 'Not Allowed Panel',
                thicknessMm: 200, // Different thickness = different code
            })
            const data = validOrderData()
            data.items = [{ ProductMasterId: notAllowedProduct.id, lengthMm: 3000, quantity: 1, displayOrder: 1 }]

            await expect(
                createOrderUseCase.execute({
                    projectId: project.id,
                    CreatedByAccountId: account.id,
                    actorRole: 'Customer Creator',
                    data,
                })
            ).rejects.toThrow()
        })

        it('should throw when delivery start date is too early', async () => {
            const data = validOrderData()
            data.deliveryStartDate = '2026-01-20' // Only 1 day lead time, need 7

            await expect(
                createOrderUseCase.execute({
                    projectId: project.id,
                    CreatedByAccountId: account.id,
                    actorRole: 'Customer Creator',
                    data,
                })
            ).rejects.toThrow()
        })

        it('should throw when total weight exceeds truck upper tolerance bound', async () => {
            // Create heavy order: 44.2 × 0.6 × 6 × 100 = 15,912 kg > 12 ton (10 + 2 tolerance)
            const data = validOrderData()
            data.items = [{ ProductMasterId: panelProduct.id, lengthMm: 6000, quantity: 100, displayOrder: 1 }]

            await expect(
                createOrderUseCase.execute({
                    projectId: project.id,
                    CreatedByAccountId: account.id,
                    actorRole: 'Customer Creator',
                    data,
                })
            ).rejects.toThrow()
        })

        it('should throw when total weight exceeds aggregate capacity of multiple trucks', async () => {
            const data = validOrderData()
            data.truckCount = 2
            // 44.2 * 0.6 * 6 * 151 = 24,027.12 kg > 24,000 kg for two trucks.
            data.items = [{ ProductMasterId: panelProduct.id, lengthMm: 6000, quantity: 151, displayOrder: 1 }]

            await expect(
                createOrderUseCase.execute({
                    projectId: project.id,
                    CreatedByAccountId: account.id,
                    actorRole: 'Customer Creator',
                    data,
                })
            ).rejects.toThrow()
        })

        it('saves a valid unmapped length with null BSO line references', async () => {
            const data = validOrderData()
            data.items = [{ ProductMasterId: panelProduct.id, lengthMm: 1100, quantity: 1, displayOrder: 1 }]
            const { ProjectBsoLineProduct, OrderItem, sequelize } = getDb()
            expect(await ProjectBsoLineProduct.count({ where: {
                ProjectId: project.id, ProductMasterId: panelProduct.id, lengthMm: 1100, isActiveFromBc: true,
            } })).toBe(0)
            const querySpy = vi.spyOn(sequelize, 'query')
            try {
                const result = await createOrderUseCase.execute({
                    projectId: project.id, CreatedByAccountId: account.id, actorRole: 'Customer Creator', data,
                })
                const saved = await OrderItem.findOne({ where: { OrderId: result.orders[0].id } })
                expect(saved.lengthMm).toBe(1100)
                expect(saved.BcBlanketSalesOrderLineId).toBeNull()
                expect(saved.bcBlanketOrderNo).toBeNull()
                expect(saved.bcBlanketOrderLineNo).toBeNull()
                expect(saved.bcBlanketOrderLineItemNo).toBeNull()
                expect(querySpy.mock.calls.some(([sql]) => typeof sql === 'string' && sql.includes('tb_project_bso_line_product'))).toBe(false)
            } finally {
                querySpy.mockRestore()
            }
        })

        it.each(['inactive', 'wrong-bso'])('confirm ignores %s candidates using the real scoped mapping query', async (kind) => {
            // Exercise real candidate filtering while keeping BC unreachable even on regression.
            const { ProjectBsoLineProduct } = getDb()
            const result = await createOrderUseCase.execute({
                projectId: project.id, CreatedByAccountId: account.id, actorRole: 'Customer Creator', data: validOrderData(),
            })
            const mapping = await ProjectBsoLineProduct.findOne({ where: {
                ProjectId: project.id, ProductMasterId: panelProduct.id, lengthMm: 3000,
            } })
            const original = { isActiveFromBc: mapping.isActiveFromBc, bcBlanketOrderNo: mapping.bcBlanketOrderNo }
            const availabilitySpy = vi.spyOn(bsoAvailability, 'fetchBsoLineAvailabilities').mockResolvedValue(new Map())
            try {
                await mapping.update(kind === 'inactive' ? { isActiveFromBc: false } : { bcBlanketOrderNo: 'BSO-OTHER-TEST' })
                const allocation = await planOrderBsoConfirmAllocation({ orderId: result.orders[0].id })
                expect(allocation).toMatchObject({ ok: false, details: { summary: { totalItems: 1, unmappedItems: 1 } } })
                expect(availabilitySpy).not.toHaveBeenCalled()
            } finally {
                await mapping.update(original)
                availabilitySpy.mockRestore()
            }
        })

        it('rejects an off-step length even if the BSO contains that length', async () => {
            const data = validOrderData()
            data.items = [{ ProductMasterId: panelProduct.id, lengthMm: 1050, quantity: 1, displayOrder: 1 }]
            await ensureProjectBsoMappingsForOrderItems(project.id, data.items)
            await expect(
                createOrderUseCase.execute({
                    projectId: project.id,
                    CreatedByAccountId: account.id,
                    actorRole: 'Customer Creator',
                    data,
                })
            ).rejects.toMatchObject({ num: 400, message: 'Panel length must follow the allowed step increment' })
        })

        it('should throw when DELIVERY uses null truck and shipping fields', async () => {
            const data = validOrderData()
            data.fulfillmentMethod = ORDER.FULFILLMENT_METHOD.DELIVERY
            data.TruckId = null
            data.truckCount = null
            data.lorryCrane = null
            data.shippingName = null
            data.shippingCompany = null
            data.shippingPhone = null
            data.shippingAddress = null
            data.postalCode = null

            await expect(
                createOrderUseCase.execute({
                    projectId: project.id,
                    CreatedByAccountId: account.id,
                    actorRole: 'Customer Creator',
                    data,
                })
            ).rejects.toThrow()
        })

        it('should throw when displayOrder has duplicate values', async () => {
            const data = validOrderData()
            data.items = [
                { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 1, displayOrder: 1 },
                { ProductMasterId: accessoryProduct.id, quantity: 2, displayOrder: 1 },
            ]

            await expect(
                createOrderUseCase.execute({
                    projectId: project.id,
                    CreatedByAccountId: account.id,
                    actorRole: 'Customer Creator',
                    data,
                })
            ).rejects.toThrow()
        })

        it('should throw when displayOrder sequence has gaps', async () => {
            const data = validOrderData()
            data.items = [
                { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 1, displayOrder: 1 },
                { ProductMasterId: accessoryProduct.id, quantity: 2, displayOrder: 3 },
            ]

            await expect(
                createOrderUseCase.execute({
                    projectId: project.id,
                    CreatedByAccountId: account.id,
                    actorRole: 'Customer Creator',
                    data,
                })
            ).rejects.toThrow()
        })
    })
})
