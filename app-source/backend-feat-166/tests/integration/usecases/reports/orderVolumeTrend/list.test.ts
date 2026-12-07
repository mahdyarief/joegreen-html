/**
 * Order Volume Trend - History List Integration Tests
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { cleanTablesAndReseed } from '../../../../setup'
import {
    ROLE_ID,
    assignProductsToProject,
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestOrder,
    createTestPanelProduct,
    createTestProject,
    createTestTruck,
} from '../../../../fixtures'
import { ORDER } from '../../../../../src/constants/AppConstants'
import { customerApprovalUseCase } from '../../../../../src/usecases/order/flow/CustomerApprovalUseCase'
import { adminApprovalUseCase } from '../../../../../src/usecases/order/flow/AdminApprovalUseCase'
import { listOrderVolumeTrendHistoryUseCase } from '../../../../../src/usecases/reports/orderVolumeTrend/ListOrderVolumeTrendHistoryUseCase'

let productCounter = 0
let truckCounter = 0
type OrderId = string | number
const BASE_QUERY = {
    dateFrom: '2026-01-01',
    dateTo: '2026-01-31',
}

interface SeededData {
    customerAId: string
    productAId: string
    orderA1: { id: OrderId; orderCode: string }
    orderA2: { id: OrderId; orderCode: string }
    orderB1: { id: OrderId; orderCode: string }
}

let seeded: SeededData

const createOrderActors = async () => {
    const customer = await createTestCustomer()
    const project = await createTestProject(customer.id)
    const creator = await createTestCustomerAccount(customer.id, {
        RoleId: ROLE_ID.CUSTOMER_CREATOR,
        ProjectIds: [project.id],
    })
    const approver = await createTestCustomerAccount(customer.id, {
        RoleId: ROLE_ID.CUSTOMER_APPROVER,
        ProjectIds: [project.id],
    })
    const admin = await createTestInternalAccount({ RoleId: ROLE_ID.ADMIN })

    return { customer, project, creator, approver, admin }
}

const createPanelProduct = async (namePrefix: string, widthMm = 600) => {
    productCounter += 1
    return createTestPanelProduct({
        name: `${namePrefix} ${productCounter}`,
        widthMm,
        thicknessMm: 100 + productCounter,
    })
}

const createOrder = async (params: {
    projectId: string
    creatorId: string
    truckId: string
    panelProductId: string
    deliveryStartDate: string
    deliveryEndDate: string
    items: Array<{ ProductMasterId: string; lengthMm: number; quantity: number }>
}) => {
    return (await createTestOrder(
        {
            projectId: params.projectId,
            accountId: params.creatorId,
            truckId: params.truckId,
            panelProductId: params.panelProductId,
        },
        {
            deliveryStartDate: params.deliveryStartDate,
            deliveryEndDate: params.deliveryEndDate,
            items: params.items,
        }
    ))[0] as { id: OrderId; orderCode: string }
}

const confirmOrder = async (params: {
    orderId: OrderId
    approverId: string
    adminId: string
    projectId: string
}) => {
    await customerApprovalUseCase.execute({
        orderId: params.orderId,
        roleId: ROLE_ID.CUSTOMER_APPROVER,
        userId: params.approverId,
        actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
        activeProjectId: params.projectId,
        data: { action: 'approve' },
    })

    await adminApprovalUseCase.execute({
        orderId: params.orderId,
        roleId: ROLE_ID.ADMIN,
        userId: params.adminId,
        actorRole: ORDER.ACTOR_ROLE.ADMIN,
        data: { action: 'approve' },
    })
}

const setOrderCreatedAt = async (orderId: OrderId, createdAtUtcIso: string) => {
    const { Order } = (global as any).DB_PRIMARY
    await Order.update({ createdAt: new Date(createdAtUtcIso) }, { where: { id: orderId } })
}

describe.skip('OrderVolumeTrend History', () => {
    beforeAll(async () => {
        productCounter = 0
        truckCounter = 0
        await cleanTablesAndReseed(
            'tb_notification',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_item',
            'tb_project_allowed_product',
            'tb_project_account',
            'tb_project',
            'tb_customer',
            'tb_account',
            'tb_truck',
            'tb_upload',
            'tb_product_master',
            'tb_sequence'
        )
        const groupA = await createOrderActors()
        const groupB = await createOrderActors()
        const productA = await createPanelProduct('Seed History A')
        const productB = await createPanelProduct('Seed History B')

        await assignProductsToProject(groupA.project.id, [productA.id, productB.id])
        await assignProductsToProject(groupB.project.id, [productA.id, productB.id])

        truckCounter += 1
        const truckA = await createTestTruck({ maxLoadTon: 10 + truckCounter })
        truckCounter += 1
        const truckB = await createTestTruck({ maxLoadTon: 10 + truckCounter })

        const orderA1 = await createOrder({
            projectId: groupA.project.id,
            creatorId: groupA.creator.id,
            truckId: truckA.id,
            panelProductId: productA.id,
            deliveryStartDate: '2026-01-20',
            deliveryEndDate: '2026-01-24',
            items: [
                { ProductMasterId: productA.id, lengthMm: 3000, quantity: 2 }, // 3.6 m2
                { ProductMasterId: productB.id, lengthMm: 2000, quantity: 1 }, // 1.2 m2
            ],
        })
        const orderA2 = await createOrder({
            projectId: groupA.project.id,
            creatorId: groupA.creator.id,
            truckId: truckA.id,
            panelProductId: productB.id,
            deliveryStartDate: '2026-01-25',
            deliveryEndDate: '2026-01-26',
            items: [{ ProductMasterId: productB.id, lengthMm: 2000, quantity: 5 }], // 6 m2
        })
        const orderB1 = await createOrder({
            projectId: groupB.project.id,
            creatorId: groupB.creator.id,
            truckId: truckB.id,
            panelProductId: productA.id,
            deliveryStartDate: '2026-01-28',
            deliveryEndDate: '2026-01-29',
            items: [{ ProductMasterId: productA.id, lengthMm: 3000, quantity: 4 }], // 7.2 m2
        })
        const orderDraft = await createOrder({
            projectId: groupA.project.id,
            creatorId: groupA.creator.id,
            truckId: truckA.id,
            panelProductId: productA.id,
            deliveryStartDate: '2026-01-30',
            deliveryEndDate: '2026-01-31',
            items: [{ ProductMasterId: productA.id, lengthMm: 3000, quantity: 99 }],
        })

        await confirmOrder({ orderId: orderA1.id, approverId: groupA.approver.id, adminId: groupA.admin.id, projectId: groupA.project.id })
        await confirmOrder({ orderId: orderA2.id, approverId: groupA.approver.id, adminId: groupA.admin.id, projectId: groupA.project.id })
        await confirmOrder({ orderId: orderB1.id, approverId: groupB.approver.id, adminId: groupB.admin.id, projectId: groupB.project.id })

        await setOrderCreatedAt(orderA1.id, '2026-01-10T03:00:00.000Z')
        await setOrderCreatedAt(orderA2.id, '2026-01-13T03:00:00.000Z')
        await setOrderCreatedAt(orderB1.id, '2026-01-10T07:00:00.000Z')
        await setOrderCreatedAt(orderDraft.id, '2026-01-10T10:00:00.000Z')

        seeded = {
            customerAId: groupA.customer.id,
            productAId: productA.id,
            orderA1,
            orderA2,
            orderB1,
        }
    })

    it('should return paginated history with accurate nested fields and metrics', async () => {
        const result = await listOrderVolumeTrendHistoryUseCase.execute({
            ...BASE_QUERY,
            page: 1,
            pageSize: 2,
        })

        expect(result.count).toBe(3)
        expect(result.page).toBe(1)
        expect(result.pageSize).toBe(2)
        expect(result.pageNum).toBe(2)
        expect(result.records.length).toBe(2)

        // Default sort: orderDate DESC -> A2 (Jan 13) then B1 (Jan 10 07:00)
        expect(result.records[0].orderCode).toBe(seeded.orderA2.orderCode)
        expect(result.records[0].totalPieces).toBe(5)
        expect(result.records[0].totalM2).toBeCloseTo(6, 2)
        expect(result.records[0].products).toEqual(expect.arrayContaining(['Seed History B 2']))
        expect(result.records[0].customer).toEqual(
            expect.objectContaining({ id: seeded.customerAId })
        )

        expect(result.records[1].orderCode).toBe(seeded.orderB1.orderCode)
        expect(result.records[1].totalPieces).toBe(4)
        expect(result.records[1].totalM2).toBeCloseTo(7.2, 2)
        expect(result.records[1].customer).toEqual(
            expect.objectContaining({ id: expect.any(String) })
        )
        expect(result.records[1].project).toEqual(
            expect.objectContaining({ id: expect.any(String), code: expect.any(String), name: expect.any(String) })
        )
    })

    it('should sort by totalPieces DESC', async () => {
        const result = await listOrderVolumeTrendHistoryUseCase.execute({
            ...BASE_QUERY,
            page: 1,
            pageSize: 10,
            sortBy: 'totalPieces',
            sortOrder: 'DESC',
        })

        expect(result.records.length).toBe(3)
        expect(result.records.map((item) => item.totalPieces)).toEqual([5, 4, 3])
    })

    it('should apply CustomerId and ProductMasterId filters (order-level existence)', async () => {
        const result = await listOrderVolumeTrendHistoryUseCase.execute({
            ...BASE_QUERY,
            page: 1,
            pageSize: 10,
            CustomerId: seeded.customerAId,
            ProductMasterId: seeded.productAId,
        })

        expect(result.count).toBe(1)
        expect(result.records.length).toBe(1)
        expect(result.records[0].orderCode).toBe(seeded.orderA1.orderCode)
        // Includes all panel items in matched order, not only ProductMasterId rows.
        expect(result.records[0].totalPieces).toBe(3)
        expect(result.records[0].totalM2).toBeCloseTo(4.8, 2)
        expect(result.records[0].products).toEqual(
            expect.arrayContaining(['Seed History A 1', 'Seed History B 2'])
        )
    })

    it('should throw when date range is invalid', async () => {
        await expect(
            listOrderVolumeTrendHistoryUseCase.execute({
                dateFrom: '2026-02-01',
                dateTo: '2026-01-01',
                page: 1,
                pageSize: 10,
            })
        ).rejects.toThrow()
    })
})
