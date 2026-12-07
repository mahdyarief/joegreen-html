/**
 * CustomerApproval Integration Tests
 * Tests for customer approval flow (approve/reject) with status/log validation
 */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { customerApprovalUseCase } from '../../../../../src/usecases/order/flow/CustomerApprovalUseCase'
import { cleanTablesAndReseed } from '../../../../setup'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestProject,
    createTestPanelProduct,
    createTestTruck,
    createTestOrder,
    createTestSystemSetting,
    assignProductsToProject,
    ROLE_ID,
} from '../../../../fixtures'
import { ORDER } from '../../../../../src/constants/AppConstants'

describe('CustomerApproval', () => {
    let customer: { id: string }
    let project: { id: string }
    let creatorAccount: { id: string }
    let approverAccount: { id: string }
    let adminAccount: { id: string }
    let truck: { id: string }
    let panelProduct: { id: string }
    let createdOrder: { id: number; orderCode: string }
    const uniqueEmail = (prefix: string) =>
        `${prefix}-${Math.random().toString(36).slice(2)}@example.com`

    beforeAll(async () => {
        await cleanTablesAndReseed(
            'tb_truck',
            'tb_delivery_blackout',
            'tb_system_setting',
            'tb_notification',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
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
        await assignProductsToProject(project.id, [panelProduct.id])
    })

    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_notification',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order'
        )

        createdOrder = (await createTestOrder({
            projectId: project.id,
            accountId: creatorAccount.id,
            truckId: truck.id,
            panelProductId: panelProduct.id,
        }))[0]
    })

    it('should approve order and create status log', async () => {
        const result = await customerApprovalUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.CUSTOMER_APPROVER,
            userId: approverAccount.id,
            actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
            activeProjectId: project.id,
            customerId: customer.id,
            data: { action: 'approve' },
        })

        expect(result.status).toBe(ORDER.STATUS.ORDER_SENT)

        const { Order, OrderStatusLog } = (global as any).DB_PRIMARY
        const order = await Order.findByPk(createdOrder.id)
        expect(order.status).toBe(ORDER.STATUS.ORDER_SENT)

        const logs = await OrderStatusLog.findAll({ where: { OrderId: createdOrder.id } })
        expect(logs.some((log: any) => log.toStatus === ORDER.STATUS.ORDER_SENT)).toBe(true)

        const { Notification } = (global as any).DB_PRIMARY
        const notifications = await Notification.findAll({
            where: { RefId: String(createdOrder.id), type: 'ORDER_SENT' },
        })
        expect(notifications.length).toBe(1)
        expect(notifications[0].UserId).toBe(adminAccount.id)
    })

    it('should reject order with note and create status log', async () => {
        const result = await customerApprovalUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.CUSTOMER_APPROVER,
            userId: approverAccount.id,
            actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
            activeProjectId: project.id,
            customerId: customer.id,
            data: { action: 'reject', note: 'Incorrect delivery schedule' },
        })

        expect(result.status).toBe(ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER)

        const { Order, OrderStatusLog } = (global as any).DB_PRIMARY
        const order = await Order.findByPk(createdOrder.id)
        expect(order.rejectNote).toBe('Incorrect delivery schedule')

        const logs = await OrderStatusLog.findAll({ where: { OrderId: createdOrder.id } })
        const rejectLog = logs.find((log: any) => log.toStatus === ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER)
        expect(rejectLog).toBeDefined()
        expect(rejectLog.note).toBe('Incorrect delivery schedule')

        const { Notification } = (global as any).DB_PRIMARY
        const notifications = await Notification.findAll({
            where: { RefId: String(createdOrder.id), type: 'ORDER_REJECTED_BY_CUSTOMER' },
        })
        expect(notifications.length).toBe(1)
        expect(notifications[0].UserId).toBe(creatorAccount.id)
    })

    it('should throw when reject has no note', async () => {
        await expect(
            customerApprovalUseCase.execute({
                orderId: createdOrder.id,
                roleId: ROLE_ID.CUSTOMER_APPROVER,
                userId: approverAccount.id,
                actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
                activeProjectId: project.id,
                customerId: customer.id,
                data: { action: 'reject' },
            })
        ).rejects.toThrow()
    })

    it('should throw when status is not order_created', async () => {
        const { Order } = (global as any).DB_PRIMARY
        await Order.update(
            { status: ORDER.STATUS.ORDER_SENT },
            { where: { id: createdOrder.id } }
        )

        await expect(
            customerApprovalUseCase.execute({
                orderId: createdOrder.id,
                roleId: ROLE_ID.CUSTOMER_APPROVER,
                userId: approverAccount.id,
                actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
                activeProjectId: project.id,
                customerId: customer.id,
                data: { action: 'approve' },
            })
        ).rejects.toThrow()
    })

    it('should throw when role is not customer approver', async () => {
        await expect(
            customerApprovalUseCase.execute({
                orderId: createdOrder.id,
                roleId: ROLE_ID.CUSTOMER_CREATOR,
                userId: creatorAccount.id,
                actorRole: ORDER.ACTOR_ROLE.CUSTOMER_CREATOR,
                activeProjectId: project.id,
                customerId: customer.id,
                data: { action: 'approve' },
            })
        ).rejects.toThrow()
    })

    it('should throw when customer active project does not match order project', async () => {
        await expect(
            customerApprovalUseCase.execute({
                orderId: createdOrder.id,
                roleId: ROLE_ID.CUSTOMER_APPROVER,
                userId: approverAccount.id,
                actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
                activeProjectId: '00000000-0000-0000-0000-000000000000',
                customerId: customer.id,
                data: { action: 'approve' },
            })
        ).rejects.toThrow()
    })
})
