/**
 * Order Volume Trend - Volume Trend Integration Tests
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
import { getOrderVolumeTrendVolumeTrendUseCase } from '../../../../../src/usecases/reports/orderVolumeTrend/GetOrderVolumeTrendVolumeTrendUseCase'

let productCounter = 0
let truckCounter = 0
type OrderId = string | number

interface SeededData {
    customerAId: string
    productAId: string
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
    items: Array<{ ProductMasterId: string; lengthMm: number; quantity: number }>
}) => {
    return (await createTestOrder(
        {
            projectId: params.projectId,
            accountId: params.creatorId,
            truckId: params.truckId,
            panelProductId: params.panelProductId,
        },
        { items: params.items }
    ))[0]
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

describe.skip('OrderVolumeTrend VolumeTrend', () => {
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
        const productA = await createPanelProduct('Seed Volume A')
        const productB = await createPanelProduct('Seed Volume B')

        await assignProductsToProject(groupA.project.id, [productA.id, productB.id])
        await assignProductsToProject(groupB.project.id, [productA.id, productB.id])

        truckCounter += 1
        const truckA = await createTestTruck({ maxLoadTon: 10 + truckCounter })
        truckCounter += 1
        const truckB = await createTestTruck({ maxLoadTon: 10 + truckCounter })

        const o1 = await createOrder({
            projectId: groupA.project.id,
            creatorId: groupA.creator.id,
            truckId: truckA.id,
            panelProductId: productA.id,
            items: [
                { ProductMasterId: productA.id, lengthMm: 3000, quantity: 2 }, // 3.6 m2
                { ProductMasterId: productB.id, lengthMm: 2000, quantity: 1 }, // 1.2 m2
            ],
        })
        const o2 = await createOrder({
            projectId: groupA.project.id,
            creatorId: groupA.creator.id,
            truckId: truckA.id,
            panelProductId: productB.id,
            items: [{ ProductMasterId: productB.id, lengthMm: 2000, quantity: 5 }], // 6 m2
        })
        const o3 = await createOrder({
            projectId: groupB.project.id,
            creatorId: groupB.creator.id,
            truckId: truckB.id,
            panelProductId: productA.id,
            items: [{ ProductMasterId: productA.id, lengthMm: 3000, quantity: 4 }], // 7.2 m2
        })
        const o4 = await createOrder({
            projectId: groupA.project.id,
            creatorId: groupA.creator.id,
            truckId: truckA.id,
            panelProductId: productA.id,
            items: [{ ProductMasterId: productA.id, lengthMm: 4000, quantity: 1 }], // 2.4 m2
        })
        const o5Draft = await createOrder({
            projectId: groupA.project.id,
            creatorId: groupA.creator.id,
            truckId: truckA.id,
            panelProductId: productA.id,
            items: [{ ProductMasterId: productA.id, lengthMm: 3000, quantity: 99 }],
        })
        const o6 = await createOrder({
            projectId: groupB.project.id,
            creatorId: groupB.creator.id,
            truckId: truckB.id,
            panelProductId: productB.id,
            items: [{ ProductMasterId: productB.id, lengthMm: 2000, quantity: 2 }], // 2.4 m2
        })

        await confirmOrder({ orderId: o1.id, approverId: groupA.approver.id, adminId: groupA.admin.id, projectId: groupA.project.id })
        await confirmOrder({ orderId: o2.id, approverId: groupA.approver.id, adminId: groupA.admin.id, projectId: groupA.project.id })
        await confirmOrder({ orderId: o3.id, approverId: groupB.approver.id, adminId: groupB.admin.id, projectId: groupB.project.id })
        await confirmOrder({ orderId: o4.id, approverId: groupA.approver.id, adminId: groupA.admin.id, projectId: groupA.project.id })
        await confirmOrder({ orderId: o6.id, approverId: groupB.approver.id, adminId: groupB.admin.id, projectId: groupB.project.id })

        await setOrderCreatedAt(o1.id, '2026-01-10T03:00:00.000Z')
        await setOrderCreatedAt(o2.id, '2026-01-13T03:00:00.000Z')
        await setOrderCreatedAt(o3.id, '2026-02-02T03:00:00.000Z')
        await setOrderCreatedAt(o4.id, '2026-02-03T03:00:00.000Z')
        await setOrderCreatedAt(o5Draft.id, '2026-01-10T04:00:00.000Z')
        await setOrderCreatedAt(o6.id, '2026-02-05T03:00:00.000Z')

        seeded = {
            customerAId: groupA.customer.id,
            productAId: productA.id,
        }
    })

    it('should return accurate daily trend for pieces and m2', async () => {
        const pieces = await getOrderVolumeTrendVolumeTrendUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            timezone: 'Asia/Singapore',
            granularity: 'daily',
            metric: 'pieces',
        })
        expect(pieces.records.length).toBe(31)
        expect(pieces.records.find((r) => r.period === '2026-01-10')?.value).toBe(3)
        expect(pieces.records.find((r) => r.period === '2026-01-13')?.value).toBe(5)
        expect(pieces.records.find((r) => r.period === '2026-01-11')?.value).toBe(0)

        const m2 = await getOrderVolumeTrendVolumeTrendUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            timezone: 'Asia/Singapore',
            granularity: 'daily',
            metric: 'm2',
        })
        expect(m2.records.length).toBe(31)
        expect(m2.records.find((r) => r.period === '2026-01-10')?.value).toBe(4.8)
        expect(m2.records.find((r) => r.period === '2026-01-13')?.value).toBe(6)
        expect(m2.records.find((r) => r.period === '2026-01-11')?.value).toBe(0)
    })

    it('should group by weekly with Monday as week start', async () => {
        const result = await getOrderVolumeTrendVolumeTrendUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-02-28',
            timezone: 'Asia/Singapore',
            granularity: 'weekly',
            metric: 'pieces',
        })

        expect(result.records).toEqual([
            { period: '2025-12-29', value: 0 },
            { period: '2026-01-05', value: 3 },
            { period: '2026-01-12', value: 5 },
            { period: '2026-01-19', value: 0 },
            { period: '2026-01-26', value: 0 },
            { period: '2026-02-02', value: 7 },
            { period: '2026-02-09', value: 0 },
            { period: '2026-02-16', value: 0 },
            { period: '2026-02-23', value: 0 },
        ])
    })

    it('should group monthly correctly for m2 metric', async () => {
        const result = await getOrderVolumeTrendVolumeTrendUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-02-28',
            timezone: 'Asia/Singapore',
            granularity: 'monthly',
            metric: 'm2',
        })

        expect(result.records).toEqual([
            { period: '2026-01', value: 10.8 },
            { period: '2026-02', value: 12 },
        ])
    })

    it('should apply CustomerId and ProductMasterId filters', async () => {
        const result = await getOrderVolumeTrendVolumeTrendUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-02-28',
            timezone: 'Asia/Singapore',
            granularity: 'daily',
            metric: 'pieces',
            CustomerId: seeded.customerAId,
            ProductMasterId: seeded.productAId,
        })

        // Matched orders: Jan 10 (o1), Feb 03 (o4).
        // Aggregation includes all panel items inside matched orders.
        expect(result.records.length).toBe(59)
        expect(result.records.find((r) => r.period === '2026-01-10')?.value).toBe(3)
        expect(result.records.find((r) => r.period === '2026-02-03')?.value).toBe(1)
        expect(result.records.find((r) => r.period === '2026-01-11')?.value).toBe(0)
    })

    it('should throw when date range is invalid', async () => {
        await expect(
            getOrderVolumeTrendVolumeTrendUseCase.execute({
                dateFrom: '2026-02-01',
                dateTo: '2026-01-01',
                metric: 'pieces',
            })
        ).rejects.toThrow()
    })
})
