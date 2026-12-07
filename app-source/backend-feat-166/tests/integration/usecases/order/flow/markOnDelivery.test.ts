/**
 * MarkOnDelivery Integration Tests
 */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { markOnDeliveryUseCase } from '../../../../../src/usecases/order/flow/MarkOnDeliveryUseCase'
import { customerApprovalUseCase } from '../../../../../src/usecases/order/flow/CustomerApprovalUseCase'
import { adminApprovalUseCase } from '../../../../../src/usecases/order/flow/AdminApprovalUseCase'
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
    createTestPendingUploadWithFile,
    assignProductsToProject,
    ROLE_ID,
} from '../../../../fixtures'
import { ORDER } from '../../../../../src/constants/AppConstants'

// Legacy flow: ON_DELIVERY (deprecated 2026/02/04)
describe.skip('MarkOnDelivery', () => {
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
            'tb_delivery_blackout',
            'tb_system_setting',
            'tb_upload',
            'tb_notification',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_item',
            'tb_project_allowed_product',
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
            'tb_upload',
            'tb_notification',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_item'
        )

        createdOrder = (await createTestOrder({
            projectId: project.id,
            accountId: creatorAccount.id,
            truckId: truck.id,
            panelProductId: panelProduct.id,
        }))[0]
    })

    const approveToConfirmed = async () => {
        await customerApprovalUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.CUSTOMER_APPROVER,
            userId: approverAccount.id,
            actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
            activeProjectId: project.id,
            customerId: customer.id,
            data: { action: 'approve' },
        })
        await adminApprovalUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.ADMIN,
            userId: adminAccount.id,
            actorRole: ORDER.ACTOR_ROLE.ADMIN,
            data: { action: 'approve' },
        })
    }

    it('should mark order as on_delivery and store deliveryOrderFileId', async () => {
        await approveToConfirmed()

        // Create PENDING upload and simulate file exists in temp storage
        const upload = await createTestPendingUploadWithFile(adminAccount.id, {
            objectKey: 'temp/orders/123/do/test.pdf',
            contentType: 'application/pdf',
        })

        const result = await markOnDeliveryUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.ADMIN,
            userId: adminAccount.id,
            actorRole: ORDER.ACTOR_ROLE.ADMIN,
            data: { deliveryOrderFileId: upload.id },
        })

        expect(result.status).toBe(ORDER.STATUS.ON_DELIVERY)

        const { Order, OrderStatusLog } = (global as any).DB_PRIMARY
        const order = await Order.findByPk(createdOrder.id)
        expect(order.status).toBe(ORDER.STATUS.ON_DELIVERY)
        expect(order.deliveryOrderFileId).toBe(upload.id)

        const logs = await OrderStatusLog.findAll({ where: { OrderId: createdOrder.id } })
        expect(logs.some((log: any) => log.toStatus === ORDER.STATUS.ON_DELIVERY)).toBe(true)
    })

    it('should throw when deliveryOrderFileId is missing', async () => {
        await approveToConfirmed()

        await expect(
            markOnDeliveryUseCase.execute({
                orderId: createdOrder.id,
                roleId: ROLE_ID.ADMIN,
                userId: adminAccount.id,
                actorRole: ORDER.ACTOR_ROLE.ADMIN,
                data: {},
            })
        ).rejects.toThrow()
    })

    it('should throw when status is not order_confirmed', async () => {
        // Create upload but don't approve order
        const upload = await createTestPendingUploadWithFile(adminAccount.id, {
            objectKey: 'temp/orders/test/do/file.pdf',
        })

        await expect(
            markOnDeliveryUseCase.execute({
                orderId: createdOrder.id,
                roleId: ROLE_ID.ADMIN,
                userId: adminAccount.id,
                actorRole: ORDER.ACTOR_ROLE.ADMIN,
                data: { deliveryOrderFileId: upload.id },
            })
        ).rejects.toThrow()
    })

    it('should throw when role is not admin', async () => {
        await approveToConfirmed()
        const upload = await createTestPendingUploadWithFile(adminAccount.id, {
            objectKey: 'temp/orders/test2/do/file.pdf',
        })

        await expect(
            markOnDeliveryUseCase.execute({
                orderId: createdOrder.id,
                roleId: ROLE_ID.CUSTOMER_APPROVER,
                userId: approverAccount.id,
                actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
                data: { deliveryOrderFileId: upload.id },
            })
        ).rejects.toThrow()
    })
})
