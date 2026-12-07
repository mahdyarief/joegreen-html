import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { trackBackgroundEffects } from '../../../mocks/TrackBackgroundEffects'
import { mockBcApiClient } from '../../../mocks/MockBcApiClient'
import { createOrderUseCase } from '../../../../src/usecases/order/CreateOrderUseCase'
import { customerApprovalUseCase } from '../../../../src/usecases/order/flow/CustomerApprovalUseCase'
import { adminApprovalUseCase } from '../../../../src/usecases/order/flow/AdminApprovalUseCase'
import { BC_INTEGRATION_OUTBOX, ORDER } from '../../../../src/constants/AppConstants'
import { cleanTablesAndReseed } from '../../../setup'
import {
    assignProductsToProject,
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestOrder,
    createTestPanelProduct,
    createTestProject,
    createTestSystemSetting,
    createTestTruck,
    ensureProjectBsoMappingsForOrderItems,
    ROLE_ID,
} from '../../../fixtures'
import { mockEmailService } from '../../../mocks/MockEmailService'

describe('Order Email Wiring', () => {
    let customer: { id: string }
    let project: { id: string }
    let creatorAccount: { id: string }
    let approverAccountOne: { id: string }
    let approverAccountTwo: { id: string }
    let adminAccount: { id: string }
    let truck: { id: string }
    let panelProduct: { id: string }
    let createdOrder: { id: number; orderCode: string }
    let creatorEmail: string
    let approverEmailOne: string
    let approverEmailTwo: string
    let adminEmail: string
    let effects: ReturnType<typeof trackBackgroundEffects>
    type CreateOrderInput = Parameters<typeof createOrderUseCase.execute>[0]['data']

    const uniqueEmail = (prefix: string) =>
        `${prefix}-${Math.random().toString(36).slice(2)}@example.com`

    const validOrderData = (): CreateOrderInput => ({
        fulfillmentMethod: ORDER.FULFILLMENT_METHOD.DELIVERY,
        TruckId: truck.id,
        truckCount: 1,
        lorryCrane: false,
        deliveryStartDate: '2026-01-26',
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

    const waitForEmailCalls = async (count: number) => {
        await vi.waitFor(() => {
            expect(mockEmailService.sendTemplate).toHaveBeenCalledTimes(count)
        })
    }

    beforeAll(async () => {
        effects = trackBackgroundEffects()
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

        creatorEmail = uniqueEmail('customer-creator')
        approverEmailOne = uniqueEmail('customer-approver-1')
        approverEmailTwo = uniqueEmail('customer-approver-2')
        adminEmail = uniqueEmail('admin')

        creatorAccount = await createTestCustomerAccount(customer.id, {
            email: creatorEmail,
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project.id],
        })
        approverAccountOne = await createTestCustomerAccount(customer.id, {
            email: approverEmailOne,
            RoleId: ROLE_ID.CUSTOMER_APPROVER,
            ProjectIds: [project.id],
        })
        approverAccountTwo = await createTestCustomerAccount(customer.id, {
            email: approverEmailTwo,
            RoleId: ROLE_ID.CUSTOMER_APPROVER,
            ProjectIds: [project.id],
        })
        adminAccount = await createTestInternalAccount({
            email: adminEmail,
            RoleId: ROLE_ID.ADMIN,
        })

        truck = await createTestTruck({ maxLoadTon: 10 })
        panelProduct = await createTestPanelProduct({ dryWeightPerM2: 44.2, widthMm: 600 })
        await assignProductsToProject(project.id, [panelProduct.id])
        await ensureProjectBsoMappingsForOrderItems(project.id, validOrderData().items)
    })

    afterEach(async () => { await effects?.drain() })
    afterAll(() => effects?.restore())

    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_notification',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order'
        )

        createdOrder = (
            await createTestOrder({
                projectId: project.id,
                accountId: creatorAccount.id,
                truckId: truck.id,
                panelProductId: panelProduct.id,
            })
        )[0]

        // Let the fixture's create-order background email finish first, then
        // clear it so each test only asserts on its own action.
        await waitForEmailCalls(1)
        await effects.drain()
        mockEmailService.sendTemplate.mockClear()
    })

    it('should send order-created email to all customer approvers', async () => {
        await createOrderUseCase.execute({
            projectId: project.id,
            CreatedByAccountId: creatorAccount.id,
            actorRole: ORDER.ACTOR_ROLE.CUSTOMER_CREATOR,
            data: validOrderData(),
        })

        await waitForEmailCalls(1)

        expect(mockEmailService.sendTemplate).toHaveBeenCalledWith(
            'orderCreatedCustomerApprover',
            expect.objectContaining({
                to: expect.arrayContaining([
                    approverEmailOne,
                    approverEmailTwo,
                ]),
            })
        )
    })

    it('should send admin review email and skip customer approval emails for internal-created order', async () => {
        await createOrderUseCase.execute({
            projectId: project.id,
            CreatedByAccountId: adminAccount.id,
            actorRole: ORDER.ACTOR_ROLE.ADMIN,
            data: validOrderData(),
            autoApproveCustomerApproval: true,
        })

        await waitForEmailCalls(1)

        const calls = mockEmailService.sendTemplate.mock.calls
        expect(calls.map(([templateKey]) => templateKey)).toEqual(['orderApprovedAdmin'])
        expect(mockEmailService.sendTemplate).toHaveBeenCalledWith(
            'orderApprovedAdmin',
            expect.objectContaining({
                to: [adminEmail],
            })
        )
    })

    it('should send creator and admin emails when customer approver approves', async () => {
        await customerApprovalUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.CUSTOMER_APPROVER,
            userId: approverAccountOne.id,
            actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
            activeProjectId: project.id,
            customerId: customer.id,
            data: { action: 'approve' },
        })

        await waitForEmailCalls(2)

        expect(mockEmailService.sendTemplate).toHaveBeenNthCalledWith(
            1,
            'orderApprovedCreator',
            expect.objectContaining({
                to: [creatorEmail],
            })
        )
        expect(mockEmailService.sendTemplate).toHaveBeenNthCalledWith(
            2,
            'orderApprovedAdmin',
            expect.objectContaining({
                to: [adminEmail],
            })
        )
    })

    it('should send rejection email to creator when customer approver rejects', async () => {
        await customerApprovalUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.CUSTOMER_APPROVER,
            userId: approverAccountOne.id,
            actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
            activeProjectId: project.id,
            customerId: customer.id,
            data: { action: 'reject', note: 'Please revise the order' },
        })

        await waitForEmailCalls(1)

        expect(mockEmailService.sendTemplate).toHaveBeenCalledWith(
            'orderRejectedByCustomer',
            expect.objectContaining({
                to: [creatorEmail],
                data: expect.objectContaining({
                    rows: expect.arrayContaining([
                        expect.objectContaining({
                            label: 'Reject Reason',
                            value: 'Please revise the order',
                        }),
                    ]),
                }),
            })
        )
    })

    it('should send rejection email to creator and all customer approvers when admin rejects', async () => {
        await customerApprovalUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.CUSTOMER_APPROVER,
            userId: approverAccountOne.id,
            actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
            activeProjectId: project.id,
            customerId: customer.id,
            data: { action: 'approve' },
        })

        await waitForEmailCalls(2)
        mockEmailService.sendTemplate.mockClear()

        await adminApprovalUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.ADMIN,
            userId: adminAccount.id,
            actorRole: ORDER.ACTOR_ROLE.ADMIN,
            data: { action: 'reject', note: 'Please adjust the order detail' },
        })

        await waitForEmailCalls(1)

        expect(mockEmailService.sendTemplate).toHaveBeenCalledWith(
            'orderRejectedByAdmin',
            expect.objectContaining({
                to: expect.arrayContaining([
                    creatorEmail,
                    approverEmailOne,
                    approverEmailTwo,
                ]),
                data: expect.objectContaining({
                    rows: expect.arrayContaining([
                        expect.objectContaining({
                            label: 'Reject Reason',
                            value: 'Please adjust the order detail',
                        }),
                    ]),
                }),
            })
        )
    })

    it('should queue BC confirmation without sending the held admin approval email', async () => {
        await customerApprovalUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.CUSTOMER_APPROVER,
            userId: approverAccountOne.id,
            actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
            activeProjectId: project.id,
            customerId: customer.id,
            data: { action: 'approve' },
        })

        await waitForEmailCalls(2)
        await effects.drain()
        mockEmailService.sendTemplate.mockClear()

        const order = await (global as any).DB_PRIMARY.Order.findByPk(createdOrder.id)
        mockBcApiClient.get.mockResolvedValue({
            value: [{ no: order.bcBlanketOrderNo, bsoStatus: 'In Progress' }],
        })
        mockBcApiClient.request.mockResolvedValue({ value: 999999 })
        const result = await adminApprovalUseCase.execute({
            orderId: createdOrder.id,
            roleId: ROLE_ID.ADMIN,
            userId: adminAccount.id,
            actorRole: ORDER.ACTOR_ROLE.ADMIN,
            data: { action: 'approve' },
        })

        await effects.drain()
        expect(result.status).toBe(ORDER.STATUS.ORDER_SENT)
        expect(result.bcSoStagingStatus).toBe(BC_INTEGRATION_OUTBOX.STATUS.PENDING)
        expect(result.isBcProcessing).toBe(true)
        expect(mockEmailService.sendTemplate).not.toHaveBeenCalled()
    })
})
