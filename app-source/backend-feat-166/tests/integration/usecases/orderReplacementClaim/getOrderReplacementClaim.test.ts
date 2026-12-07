/**
 * GetOrderReplacementClaimUseCase Integration Tests
 * Critical-path tests for replacement claim detail by ID.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { cleanTablesAndReseed } from '../../../setup'
import {
    assignProductsToProject,
    createTestAccessoryProduct,
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestOrder,
    createTestPanelProduct,
    createTestPendingUploadWithFile,
    createTestProject,
    createTestSystemSetting,
    createTestTruck,
    ROLE_ID,
} from '../../../fixtures'
import { mockStorageProvider } from '../../../mocks/MockStorageProvider'
import { createOrderReplacementClaimUseCase } from '../../../../src/usecases/orderReplacementClaim/CreateOrderReplacementClaimUseCase'
import { approveOrderReplacementClaimUseCase } from '../../../../src/usecases/orderReplacementClaim/ApproveOrderReplacementClaimUseCase'
import { getOrderReplacementClaimUseCase } from '../../../../src/usecases/orderReplacementClaim/GetOrderReplacementClaimUseCase'
import { ORDER, ORDER_REPLACEMENT_CLAIM } from '../../../../src/constants/AppConstants'

describe.sequential('GetOrderReplacementClaimUseCase', () => {
    let customer: { id: string }
    let project1: { id: string }
    let project2: { id: string }
    let claimCreator: { id: string }
    let reviewer: { id: string }
    let truck: { id: string }
    let panelProduct: { id: string }
    let accessoryProduct: { id: string }

    let approvedClaimIdProject1: string
    let submittedClaimIdProject2: string
    let photoUploadIdProject1: string

    const getDb = () => (global as any).DB_PRIMARY

    const createConfirmedOrderWithTwoItems = async (projectId: string) => {
        const orders = await createTestOrder(
            {
                projectId,
                accountId: claimCreator.id,
                truckId: truck.id,
                panelProductId: panelProduct.id,
            },
            {
                items: [
                    { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 5 },
                    { ProductMasterId: accessoryProduct.id, quantity: 8 },
                ],
            }
        )
        const createdOrder = orders[0]

        const { Order, OrderItem } = getDb()
        await Order.update(
            { status: ORDER.STATUS.ORDER_CONFIRMED },
            { where: { id: createdOrder.id } }
        )

        const orderItems = await OrderItem.findAll({
            where: { OrderId: createdOrder.id },
            attributes: ['id', 'quantity'],
            order: [['displayOrder', 'ASC']],
        })

        return {
            orderId: createdOrder.id,
            orderItems,
        }
    }

    beforeAll(async () => {
        await cleanTablesAndReseed(
            'tb_order_replacement_claim_item_photo',
            'tb_order_replacement_claim_item',
            'tb_order_replacement_claim',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_notification',
            'tb_project_allowed_product',
            'tb_project_account',
            'tb_account',
            'tb_project',
            'tb_customer',
            'tb_truck',
            'tb_upload',
            'tb_product_master',
            'tb_system_setting',
            'tb_sequence'
        )

        await createTestSystemSetting({
            key: 'delivery.leadTimeDays',
            value: '7',
            valueType: 'INT',
            status: 'ACTIVE',
        })

        customer = await createTestCustomer()
        project1 = await createTestProject(customer.id, { name: 'Project Alpha' })
        project2 = await createTestProject(customer.id, { name: 'Project Beta' })

        claimCreator = await createTestCustomerAccount(customer.id, {
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project1.id, project2.id],
        })
        reviewer = await createTestInternalAccount({
            RoleId: ROLE_ID.ADMIN,
        })

        truck = await createTestTruck()
        panelProduct = await createTestPanelProduct()
        accessoryProduct = await createTestAccessoryProduct()
        await assignProductsToProject(project1.id, [panelProduct.id, accessoryProduct.id])
        await assignProductsToProject(project2.id, [panelProduct.id, accessoryProduct.id])

        mockStorageProvider.reset()

        // A) Approved claim in project1 with photo (for happy-path detail assertions)
        const orderProject1 = await createConfirmedOrderWithTwoItems(project1.id)
        const upload = await createTestPendingUploadWithFile(claimCreator.id, {
            objectKey: 'temp/orders/replacement-claim/get-one-photo.jpg',
            originalName: 'get-one-photo.jpg',
            contentType: 'image/jpeg',
            isPublic: false,
        })
        await upload.update({ context: 'order:replacement-claim-photo' })
        photoUploadIdProject1 = upload.id

        const approvedClaim = await createOrderReplacementClaimUseCase.execute({
            data: {
                OrderId: orderProject1.orderId,
                type: ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
                items: [
                    {
                        OrderItemId: orderProject1.orderItems[0].id,
                        claimQty: 2,
                        displayOrder: 2,
                        reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.CHIPPED_EDGES,
                        photoUploadIds: [upload.id],
                    },
                    {
                        OrderItemId: orderProject1.orderItems[1].id,
                        claimQty: 1,
                        displayOrder: 1,
                        reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY.OTHERS,
                    },
                ],
            },
            CreatedByAccountId: claimCreator.id,
            customerId: customer.id,
            activeProjectId: project1.id,
        })
        approvedClaimIdProject1 = approvedClaim.id

        const { OrderReplacementClaimItem } = getDb()
        const approvedItems = await OrderReplacementClaimItem.findAll({
            where: { OrderReplacementClaimId: approvedClaim.id },
            attributes: ['id', 'claimQty'],
        })
        await approveOrderReplacementClaimUseCase.execute({
            replacementClaimId: approvedClaim.id,
            ReviewedByAccountId: reviewer.id,
            data: {
                action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE,
                items: approvedItems.map((item: any) => ({
                    id: item.id,
                    approvedQty: Number(item.claimQty),
                })),
            },
        })

        // B) Submitted claim in project2 (for access-scope assertions)
        const orderProject2 = await createConfirmedOrderWithTwoItems(project2.id)
        const submittedClaim = await createOrderReplacementClaimUseCase.execute({
            data: {
                OrderId: orderProject2.orderId,
                type: ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT,
                items: [
                    {
                        OrderItemId: orderProject2.orderItems[0].id,
                        claimQty: 1,
                        displayOrder: 1,
                        reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.SURFACE_FLATNESS,
                    },
                ],
            },
            CreatedByAccountId: claimCreator.id,
            customerId: customer.id,
            activeProjectId: project2.id,
        })
        submittedClaimIdProject2 = submittedClaim.id
    })

    describe('Critical Path', () => {
        it('should return replacement claim detail with items, approvedQty, and flattened photos', async () => {
            const result = await getOrderReplacementClaimUseCase.execute({
                replacementClaimId: approvedClaimIdProject1,
                roleId: ROLE_ID.CUSTOMER_CREATOR,
                customerId: customer.id,
                activeProjectId: project1.id,
            })

            expect(result.id).toBe(approvedClaimIdProject1)
            expect(result.type).toBe(ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT)
            expect(result.status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED)
            expect(result.Order).toBeDefined()
            expect(result.Order.ProjectId).toBe(project1.id)

            expect(result.items).toHaveLength(2)
            expect(result.items[0].displayOrder).toBe(1)
            expect(result.items[1].displayOrder).toBe(2)
            expect(result.items[0].approvedQty).toBeGreaterThan(0)
            expect(result.items[1].approvedQty).toBeGreaterThan(0)
            expect(result.items[0].reasonCode).toBe(ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY.OTHERS)
            expect(result.items[0]).not.toHaveProperty('reason')
            expect(result.items[1].reasonCode).toBe(ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.CHIPPED_EDGES)
            expect(result.items[1]).not.toHaveProperty('reason')

            expect(result.items[1].Photos).toHaveLength(1)
            expect(result.items[1].Photos[0].id).toBe(photoUploadIdProject1)
            expect(result.items[1].Photos[0].objectKey.startsWith('permanent/')).toBe(true)
            expect(result.items[1].Photos[0].originalName).toBe('get-one-photo.jpg')
            expect(result.items[1].Photos[0].url).toBeDefined()
            expect(result.items[1].Photos[0].UploadId).toBeUndefined()
            expect(result.permissions).toEqual({
                canMarkUnderReview: false,
                canApprove: false,
                canReject: false,
            })
        })

        it('should return not found when replacement claim does not exist', async () => {
            await expect(
                getOrderReplacementClaimUseCase.execute({
                    replacementClaimId: '01942b3a-ffff-7def-8abc-999999999999',
                    customerId: customer.id,
                    activeProjectId: project1.id,
                })
            ).rejects.toThrow()
        })

        it('should deny external access when claim order is outside active project scope', async () => {
            await expect(
                getOrderReplacementClaimUseCase.execute({
                    replacementClaimId: submittedClaimIdProject2,
                    customerId: customer.id,
                    activeProjectId: project1.id,
                })
            ).rejects.toThrow()
        })

        it('should allow internal account to read claim from any project', async () => {
            const result = await getOrderReplacementClaimUseCase.execute({
                replacementClaimId: submittedClaimIdProject2,
                roleId: ROLE_ID.ADMIN,
                customerId: null,
            })

            expect(result.id).toBe(submittedClaimIdProject2)
            expect(result.type).toBe(ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT)
            expect(result.items[0].reasonCode).toBe(ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.SURFACE_FLATNESS)
            expect(result.items[0]).not.toHaveProperty('reason')
            expect(result.permissions).toEqual({
                canMarkUnderReview: true,
                canApprove: true,
                canReject: true,
            })
        })
    })
})
