/**
 * MarkDelivered Integration Tests
 */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { markDeliveredUseCase } from '../../../../../src/usecases/order/flow/MarkDeliveredUseCase'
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

// Legacy flow: DELIVERED (deprecated 2026/02/04)
describe.skip('MarkDelivered', () => {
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
            'tb_upload',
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
            'tb_upload',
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

    const approveToOnDelivery = async (deliveryOrderFileId: string) => {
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
        await markOnDeliveryUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.ADMIN,
            userId: adminAccount.id,
            actorRole: ORDER.ACTOR_ROLE.ADMIN,
            data: { deliveryOrderFileId },
        })
    }

    it('should mark order as delivered and store POD fields', async () => {
        // Create PENDING uploads for DO and POD with mock storage files
        const doUpload = await createTestPendingUploadWithFile(adminAccount.id, {
            objectKey: 'temp/orders/1/do/file.pdf',
        })
        const podUpload = await createTestPendingUploadWithFile(adminAccount.id, {
            objectKey: 'temp/orders/1/pod/photo.jpg',
        })

        await approveToOnDelivery(doUpload.id)

        // Mark all order items as fulfilled to satisfy delivery validation
        const { OrderItem } = (global as any).DB_PRIMARY
        await OrderItem.update(
            { fulfillmentStatus: ORDER.ORDER_ITEM_STATUS.FULFILLED },
            { where: { OrderId: createdOrder.id } }
        )

        const result = await markDeliveredUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.ADMIN,
            userId: adminAccount.id,
            actorRole: ORDER.ACTOR_ROLE.ADMIN,
            data: {
                proofOfDeliveryFileId: podUpload.id,
                actualDeliveryDate: '2026-02-10T10:00:00Z',
            },
        })

        expect(result.status).toBe(ORDER.STATUS.DELIVERED)

        const { Order, OrderStatusLog } = (global as any).DB_PRIMARY
        const order = await Order.findByPk(createdOrder.id)
        expect(order.status).toBe(ORDER.STATUS.DELIVERED)
        expect(order.proofOfDeliveryFileId).toBe(podUpload.id)
        expect(order.actualDeliveryDate).toBeDefined()
        expect(order.proofOfDeliveryDate).toBeDefined()

        const logs = await OrderStatusLog.findAll({ where: { OrderId: createdOrder.id } })
        expect(logs.some((log: any) => log.toStatus === ORDER.STATUS.DELIVERED)).toBe(true)
    })

    it('should throw when stock out is not complete', async () => {
        const doUpload = await createTestPendingUploadWithFile(adminAccount.id, {
            objectKey: 'temp/orders/1/do/file.pdf',
        })
        const podUpload = await createTestPendingUploadWithFile(adminAccount.id, {
            objectKey: 'temp/orders/1/pod/photo.jpg',
        })

        await approveToOnDelivery(doUpload.id)

        await expect(
            markDeliveredUseCase.execute({
                orderId: createdOrder.id,
                roleId: ROLE_ID.ADMIN,
                userId: adminAccount.id,
                actorRole: ORDER.ACTOR_ROLE.ADMIN,
                data: {
                    proofOfDeliveryFileId: podUpload.id,
                    actualDeliveryDate: '2026-02-10T10:00:00Z',
                },
            })
        ).rejects.toThrow()
    })

    it('should throw when required fields are missing', async () => {
        const doUpload = await createTestPendingUploadWithFile(adminAccount.id, {
            objectKey: 'temp/orders/2/do/file.pdf',
        })
        const podUpload = await createTestPendingUploadWithFile(adminAccount.id, {
            objectKey: 'temp/orders/2/pod/photo.jpg',
        })
        await approveToOnDelivery(doUpload.id)

        await expect(
            markDeliveredUseCase.execute({
                orderId: createdOrder.id,
                roleId: ROLE_ID.ADMIN,
                userId: adminAccount.id,
                actorRole: ORDER.ACTOR_ROLE.ADMIN,
                data: { proofOfDeliveryFileId: podUpload.id },
            })
        ).rejects.toThrow()
    })

    it('should throw when status is not on_delivery', async () => {
        const podUpload = await createTestPendingUploadWithFile(adminAccount.id, {
            objectKey: 'temp/orders/3/pod/photo.jpg',
        })

        await expect(
            markDeliveredUseCase.execute({
                orderId: createdOrder.id,
                roleId: ROLE_ID.ADMIN,
                userId: adminAccount.id,
                actorRole: ORDER.ACTOR_ROLE.ADMIN,
                data: {
                    proofOfDeliveryFileId: podUpload.id,
                    actualDeliveryDate: '2026-02-10T10:00:00Z',
                },
            })
        ).rejects.toThrow()
    })

    it('should throw when role is not admin', async () => {
        const doUpload = await createTestPendingUploadWithFile(adminAccount.id, {
            objectKey: 'temp/orders/4/do/file.pdf',
        })
        const podUpload = await createTestPendingUploadWithFile(adminAccount.id, {
            objectKey: 'temp/orders/4/pod/photo.jpg',
        })
        await approveToOnDelivery(doUpload.id)

        await expect(
            markDeliveredUseCase.execute({
                orderId: createdOrder.id,
                roleId: ROLE_ID.CUSTOMER_APPROVER,
                userId: approverAccount.id,
                actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
                data: {
                    proofOfDeliveryFileId: podUpload.id,
                    actualDeliveryDate: '2026-02-10T10:00:00Z',
                },
            })
        ).rejects.toThrow()
    })
})
