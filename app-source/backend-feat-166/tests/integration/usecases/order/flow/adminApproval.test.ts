/**
 * AdminApproval Integration Tests
 * Tests for admin approval flow (approve/reject) with status/log validation
 */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { adminApprovalUseCase } from '../../../../../src/usecases/order/flow/AdminApprovalUseCase'
import { customerApprovalUseCase } from '../../../../../src/usecases/order/flow/CustomerApprovalUseCase'
import { cleanTablesAndReseed } from '../../../../setup'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestProject,
    createTestPanelProduct,
    createTestAccessoryProduct,
    createTestTruck,
    createTestOrder,
    createTestSystemSetting,
    assignProductsToProject,
    ROLE_ID,
} from '../../../../fixtures'
import { BC_INTEGRATION_OUTBOX, ORDER } from '../../../../../src/constants/AppConstants'
import { mockBcApiClient } from '../../../../mocks/MockBcApiClient'

describe('AdminApproval', () => {
    let customer: { id: string }
    let project: { id: string }
    let creatorAccount: { id: string }
    let approverAccount: { id: string }
    let adminAccount: { id: string }
    let truck: { id: string }
    let panelProduct: { id: string }
    let accessoryProduct: { id: string }
    let createdOrder: { id: number; orderCode: string; bcBlanketOrderNo?: string | null }
    const uniqueEmail = (prefix: string) =>
        `${prefix}-${Math.random().toString(36).slice(2)}@example.com`

    beforeAll(async () => {
        await cleanTablesAndReseed(
            'tb_truck',
            'tb_delivery_blackout',
            'tb_system_setting',
            'tb_notification',
            'tb_bc_so_staging_entry_logs',
            'tb_bc_integration_runs',
            'tb_bc_integration_outbox',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_item',
            'tb_project_allowed_product',
            'tb_project_account',
            'tb_account',
            'tb_project',
            'tb_customer',
            'tb_product_master',
            'tb_sequence'
        )

        await createTestSystemSetting({
            key: 'delivery.leadTimeDays',
            value: '7',
            valueType: 'INT',
            status: 'ACTIVE',
        })

        customer = await createTestCustomer()
        project = await createTestProject(customer.id)

        creatorAccount = await createTestCustomerAccount(customer.id, {
            email: uniqueEmail('customer-creator'),
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project.id],
        })
        approverAccount = await createTestCustomerAccount(customer.id, {
            email: uniqueEmail('customer-approver'),
            RoleId: ROLE_ID.CUSTOMER_APPROVER,
            ProjectIds: [project.id],
        })
        adminAccount = await createTestInternalAccount({ RoleId: ROLE_ID.ADMIN })

        truck = await createTestTruck({ maxLoadTon: 10 })
        panelProduct = await createTestPanelProduct({ dryWeightPerM2: 44.2, widthMm: 600 })
        accessoryProduct = await createTestAccessoryProduct({ unitWeightKg: 0.5 })
        await assignProductsToProject(project.id, [panelProduct.id, accessoryProduct.id])
    })

    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_notification',
            'tb_bc_so_staging_entry_logs',
            'tb_bc_integration_runs',
            'tb_bc_integration_outbox',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_item'
        )

        createdOrder = (await createTestOrder(
            {
                projectId: project.id,
                accountId: creatorAccount.id,
                truckId: truck.id,
                panelProductId: panelProduct.id,
            },
            {
                items: [
                    { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 5 },
                    { ProductMasterId: accessoryProduct.id, quantity: 2 },
                ],
            }
        ))[0]

        mockBcApiClient.get.mockResolvedValue({
            value: [{ no: createdOrder.bcBlanketOrderNo, bsoStatus: 'In Progress' }],
        })
        mockBcApiClient.request.mockResolvedValue({ value: 999999 })
    })

    const approveByCustomer = async () => {
        await customerApprovalUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.CUSTOMER_APPROVER,
            userId: approverAccount.id,
            actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
            activeProjectId: project.id,
            data: { action: 'approve' },
        })
    }

    it('should approve order and create status log', async () => {
        await approveByCustomer()

        const result = await adminApprovalUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.ADMIN,
            userId: adminAccount.id,
            actorRole: ORDER.ACTOR_ROLE.ADMIN,
            data: { action: 'approve' },
        })

        expect(result.status).toBe(ORDER.STATUS.ORDER_SENT)
        expect(result.bcSoStagingStatus).toBe(BC_INTEGRATION_OUTBOX.STATUS.PENDING)
        expect(result.isBcProcessing).toBe(true)

        const { Order, OrderItem, Item, BcIntegrationOutbox } = (global as any).DB_PRIMARY
        const order = await Order.findByPk(createdOrder.id)
        expect(order.status).toBe(ORDER.STATUS.ORDER_SENT)

        const items = await OrderItem.findAll({ where: { OrderId: createdOrder.id } })
        expect(items.length).toBeGreaterThan(0)

        const panelItems = items.filter((row: any) => row.category === 'PANEL')
        expect(panelItems.length).toBeGreaterThan(0)
        expect(panelItems.every((row: any) => row.ItemId && row.itemCode)).toBe(true)

        const itemIds = panelItems.map((row: any) => row.ItemId)
        const createdItems = await Item.findAll({ where: { id: itemIds } })
        expect(createdItems.length).toBe(itemIds.length)

        const accessoryItem = items.find((row: any) => row.category === 'ACCESSORY')
        expect(accessoryItem).toBeDefined()
        expect(accessoryItem.fulfillmentStatus).toBe(ORDER.ORDER_ITEM_STATUS.FULFILLED)
        expect(Number(accessoryItem.qtyOut)).toBe(Number(accessoryItem.quantity))

        const outbox = await BcIntegrationOutbox.findOne({
            where: {
                flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.SO_STAGING,
                sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.ORDER,
                sourceId: String(createdOrder.id),
            },
        })
        expect(outbox.status).toBe(BC_INTEGRATION_OUTBOX.STATUS.PENDING)
    })

    it('should reject order with note and create status log', async () => {
        await approveByCustomer()

        const result = await adminApprovalUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.ADMIN,
            userId: adminAccount.id,
            actorRole: ORDER.ACTOR_ROLE.ADMIN,
            data: { action: 'reject', note: 'Invalid order data' },
        })

        expect(result.status).toBe(ORDER.STATUS.ORDER_REJECTED_BY_ADMIN)

        const { Order, OrderStatusLog } = (global as any).DB_PRIMARY
        const order = await Order.findByPk(createdOrder.id)
        expect(order.rejectNote).toBe('Invalid order data')

        const logs = await OrderStatusLog.findAll({ where: { OrderId: createdOrder.id } })
        const rejectLog = logs.find((log: any) => log.toStatus === ORDER.STATUS.ORDER_REJECTED_BY_ADMIN)
        expect(rejectLog).toBeDefined()
        expect(rejectLog.note).toBe('Invalid order data')

        const { Notification } = (global as any).DB_PRIMARY
        const notifications = await Notification.findAll({
            where: { RefId: String(createdOrder.id), type: 'ORDER_REJECTED_BY_ADMIN' },
        })
        expect(notifications.length).toBe(1)
        expect(notifications[0].UserId).toBe(creatorAccount.id)
    })

    it('should throw when reject has no note', async () => {
        await approveByCustomer()

        await expect(
            adminApprovalUseCase.execute({
                orderId: createdOrder.id,
                roleId: ROLE_ID.ADMIN,
                userId: adminAccount.id,
                actorRole: ORDER.ACTOR_ROLE.ADMIN,
                data: { action: 'reject' },
            })
        ).rejects.toThrow()
    })

    it('should throw when role is not admin', async () => {
        await expect(
            adminApprovalUseCase.execute({
                orderId: createdOrder.id,
                roleId: ROLE_ID.CUSTOMER_CREATOR,
                userId: creatorAccount.id,
                actorRole: ORDER.ACTOR_ROLE.CUSTOMER_CREATOR,
                data: { action: 'approve' },
            })
        ).rejects.toThrow()
    })

    it('should throw when status is not order_sent', async () => {
        await expect(
            adminApprovalUseCase.execute({
                orderId: createdOrder.id,
                roleId: ROLE_ID.ADMIN,
                userId: adminAccount.id,
                actorRole: ORDER.ACTOR_ROLE.ADMIN,
                data: { action: 'approve' },
            })
        ).rejects.toThrow()
    })
})
