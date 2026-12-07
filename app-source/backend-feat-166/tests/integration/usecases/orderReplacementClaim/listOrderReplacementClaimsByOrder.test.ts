/**
 * ListOrderReplacementClaimsByOrderUseCase Integration Tests
 * Critical-path tests for claim history by order.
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
import { listOrderReplacementClaimsByOrderUseCase } from '../../../../src/usecases/orderReplacementClaim/ListOrderReplacementClaimsByOrderUseCase'
import { ORDER, ORDER_REPLACEMENT_CLAIM } from '../../../../src/constants/AppConstants'

describe.sequential('ListOrderReplacementClaimsByOrderUseCase', () => {
    let customer: { id: string }
    let project1: { id: string }
    let project2: { id: string }
    let claimCreator: { id: string }
    let reviewer: { id: string }
    let truck: { id: string }
    let panelProduct: { id: string }
    let accessoryProduct: { id: string }
    let orderIdWithDetails: number
    let detailPhotoUploadId: string
    let orderIdForPagination: number
    let approvedClaimIdForPagination: string
    let orderIdProject2: number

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
            attributes: ['id'],
            order: [['displayOrder', 'ASC']],
        })

        return {
            orderId: createdOrder.id,
            orderItems,
        }
    }

    const createPendingClaimPhoto = async () => {
        const upload = await createTestPendingUploadWithFile(claimCreator.id, {
            objectKey: 'temp/orders/replacement-claim/by-order-photo.jpg',
            originalName: 'by-order-photo.jpg',
            contentType: 'image/jpeg',
            isPublic: false,
        })
        await upload.update({ context: 'order:replacement-claim-photo' })
        return upload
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

        // Shared immutable dataset for read-only by-order tests
        // A) Order in project1 with two claim items + one photo (for shape/order assertions)
        const detailOrder = await createConfirmedOrderWithTwoItems(project1.id)
        orderIdWithDetails = detailOrder.orderId
        const upload = await createPendingClaimPhoto()
        detailPhotoUploadId = upload.id
        await createOrderReplacementClaimUseCase.execute({
            data: {
                OrderId: detailOrder.orderId,
                type: ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
                items: [
                    {
                        OrderItemId: detailOrder.orderItems[0].id,
                        claimQty: 1,
                        displayOrder: 2,
                        reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.CHIPPED_EDGES,
                        photoUploadIds: [upload.id],
                    },
                    {
                        OrderItemId: detailOrder.orderItems[1].id,
                        claimQty: 2,
                        displayOrder: 1,
                        reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY.OTHERS,
                    },
                ],
            },
            CreatedByAccountId: claimCreator.id,
            customerId: customer.id,
            activeProjectId: project1.id,
        })

        // B) Another order in project1 with two claims (submitted + approved) for filter/pagination
        const paginatedOrder = await createConfirmedOrderWithTwoItems(project1.id)
        orderIdForPagination = paginatedOrder.orderId
        await createOrderReplacementClaimUseCase.execute({
            data: {
                OrderId: paginatedOrder.orderId,
                type: ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
                items: [{ OrderItemId: paginatedOrder.orderItems[0].id, claimQty: 1, displayOrder: 1, reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.SURFACE_FLATNESS }],
            },
            CreatedByAccountId: claimCreator.id,
            customerId: customer.id,
            activeProjectId: project1.id,
        })
        const approvedClaim = await createOrderReplacementClaimUseCase.execute({
            data: {
                OrderId: paginatedOrder.orderId,
                type: ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT,
                items: [{ OrderItemId: paginatedOrder.orderItems[1].id, claimQty: 1, displayOrder: 1, reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY.TOO_COARSE }],
            },
            CreatedByAccountId: claimCreator.id,
            customerId: customer.id,
            activeProjectId: project1.id,
        })
        const { OrderReplacementClaimItem } = getDb()
        const approvedClaimItems = await OrderReplacementClaimItem.findAll({
            where: { OrderReplacementClaimId: approvedClaim.id },
            attributes: ['id', 'claimQty'],
        })
        await approveOrderReplacementClaimUseCase.execute({
            replacementClaimId: approvedClaim.id,
            ReviewedByAccountId: reviewer.id,
            data: {
                action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE,
                items: approvedClaimItems.map((item: any) => ({
                    id: item.id,
                    approvedQty: Number(item.claimQty),
                })),
            },
        })
        approvedClaimIdForPagination = approvedClaim.id

        // C) Order in project2 with claim (for access denied assertion)
        const project2Order = await createConfirmedOrderWithTwoItems(project2.id)
        orderIdProject2 = project2Order.orderId
        await createOrderReplacementClaimUseCase.execute({
            data: {
                OrderId: project2Order.orderId,
                type: ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
                items: [{ OrderItemId: project2Order.orderItems[0].id, claimQty: 1, displayOrder: 1, reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.POROUS_SURFACE }],
            },
            CreatedByAccountId: claimCreator.id,
            customerId: customer.id,
            activeProjectId: project2.id,
        })
    })

    describe('Critical Path', () => {
        it('should return claim history by order with items sorted by displayOrder and flattened photos', async () => {
            const result = await listOrderReplacementClaimsByOrderUseCase.execute({
                orderId: orderIdWithDetails,
                query: {},
                roleId: ROLE_ID.ADMIN,
                customerId: customer.id,
                activeProjectId: project1.id,
            })

            expect(result.count).toBe(1)
            expect(result.records).toHaveLength(1)

            const record = result.records[0]
            expect(record.OrderId).toBe(orderIdWithDetails)
            expect(record.type).toBe(ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT)
            expect(record.permissions).toEqual({
                canMarkUnderReview: true,
                canApprove: true,
                canReject: true,
            })
            expect(record.items).toHaveLength(2)
            expect(record.items[0].displayOrder).toBe(1)
            expect(record.items[1].displayOrder).toBe(2)
            expect(record.items[0].approvedQty).toBe(0)
            expect(record.items[1].approvedQty).toBe(0)
            expect(record.items[0].reasonCode).toBe(ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY.OTHERS)
            expect(record.items[0]).not.toHaveProperty('reason')
            expect(record.items[1].reasonCode).toBe(ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.CHIPPED_EDGES)
            expect(record.items[1]).not.toHaveProperty('reason')

            expect(record.items[1].Photos).toHaveLength(1)
            expect(record.items[1].Photos[0].id).toBe(detailPhotoUploadId)
            expect(record.items[1].Photos[0].objectKey.startsWith('permanent/')).toBe(true)
            expect(record.items[1].Photos[0].originalName).toBe('by-order-photo.jpg')
            expect(record.items[1].Photos[0].UploadId).toBeUndefined()
        })

        it('should support status filter and pagination for claims under one order', async () => {
            const filtered = await listOrderReplacementClaimsByOrderUseCase.execute({
                orderId: orderIdForPagination,
                query: { status: ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED },
                roleId: ROLE_ID.ADMIN,
                customerId: customer.id,
                activeProjectId: project1.id,
            })
            expect(filtered.count).toBe(1)
            expect(filtered.records).toHaveLength(1)
            expect(filtered.records[0].id).toBe(approvedClaimIdForPagination)
            expect(filtered.records[0].type).toBe(ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT)
            expect(filtered.records[0].permissions).toEqual({
                canMarkUnderReview: false,
                canApprove: false,
                canReject: false,
            })
            expect(filtered.records[0].items.every((item: any) => item.approvedQty > 0)).toBe(true)

            const page1 = await listOrderReplacementClaimsByOrderUseCase.execute({
                orderId: orderIdForPagination,
                query: { page: 1, pageSize: 1, sortOrder: 'DESC' },
                customerId: customer.id,
                activeProjectId: project1.id,
            })
            const page2 = await listOrderReplacementClaimsByOrderUseCase.execute({
                orderId: orderIdForPagination,
                query: { page: 2, pageSize: 1, sortOrder: 'DESC' },
                customerId: customer.id,
                activeProjectId: project1.id,
            })

            expect(page1.count).toBe(2)
            expect(page1.records).toHaveLength(1)
            expect(page1.pageNum).toBe(2)
            expect(page2.records).toHaveLength(1)
            expect(new Set([page1.records[0].id, page2.records[0].id]).size).toBe(2)
        })

        it('should deny external access when order project is outside active project scope', async () => {
            await expect(
                listOrderReplacementClaimsByOrderUseCase.execute({
                    orderId: orderIdProject2,
                    query: {},
                    customerId: customer.id,
                    activeProjectId: project1.id,
                })
            ).rejects.toThrow()
        })

        it('should return code-only reasons to internal accounts', async () => {
            const result = await listOrderReplacementClaimsByOrderUseCase.execute({
                orderId: orderIdProject2,
                query: {},
                roleId: ROLE_ID.ADMIN,
                customerId: null,
            })

            expect(result.records[0].items[0].reasonCode).toBe(ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.POROUS_SURFACE)
            expect(result.records[0].items[0]).not.toHaveProperty('reason')
        })
    })
})
