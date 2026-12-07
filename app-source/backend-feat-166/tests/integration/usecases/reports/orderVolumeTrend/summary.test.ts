/**
 * Order Volume Trend Summary Integration Tests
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
import { getOrderVolumeTrendSummaryUseCase } from '../../../../../src/usecases/reports/orderVolumeTrend/GetOrderVolumeTrendSummaryUseCase'

let productCounter = 0
let truckCounter = 0
const BASE_QUERY = {
    dateFrom: '2026-01-01',
    dateTo: '2026-01-31',
}

interface SeededData {
    customerAId: string
    productAId: string
}

let seeded: SeededData

const executeSummary = (params: Record<string, unknown>) =>
    getOrderVolumeTrendSummaryUseCase.execute({
        ...BASE_QUERY,
        ...params,
    })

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

const createAndConfirmOrder = async (params: {
    projectId: string
    creatorId: string
    approverId: string
    adminId: string
    truckId: string
    panelProductId: string
    items: Array<{ ProductMasterId: string; lengthMm: number; quantity: number }>
}) => {
    const createdOrder = (await createTestOrder(
        {
            projectId: params.projectId,
            accountId: params.creatorId,
            truckId: params.truckId,
            panelProductId: params.panelProductId,
        },
        { items: params.items }
    ))[0]

    await customerApprovalUseCase.execute({
        orderId: createdOrder.id,
        roleId: ROLE_ID.CUSTOMER_APPROVER,
        userId: params.approverId,
        actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
        activeProjectId: params.projectId,
        data: { action: 'approve' },
    })

    await adminApprovalUseCase.execute({
        orderId: createdOrder.id,
        roleId: ROLE_ID.ADMIN,
        userId: params.adminId,
        actorRole: ORDER.ACTOR_ROLE.ADMIN,
        data: { action: 'approve' },
    })

    return createdOrder
}

describe.skip('OrderVolumeTrend Summary', () => {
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

        const productA = await createPanelProduct('Seed Panel A')
        const productB = await createPanelProduct('Seed Panel B')
        const productC = await createPanelProduct('Seed Panel C')

        await assignProductsToProject(groupA.project.id, [productA.id, productB.id])
        await assignProductsToProject(groupB.project.id, [productC.id])

        truckCounter += 1
        const truckA = await createTestTruck({ maxLoadTon: 10 + truckCounter })
        truckCounter += 1
        const truckB = await createTestTruck({ maxLoadTon: 10 + truckCounter })

        // A1 confirmed: pieces 15, m2 24
        await createAndConfirmOrder({
            projectId: groupA.project.id,
            creatorId: groupA.creator.id,
            approverId: groupA.approver.id,
            adminId: groupA.admin.id,
            truckId: truckA.id,
            panelProductId: productA.id,
            items: [
                { ProductMasterId: productA.id, lengthMm: 3000, quantity: 10 },
                { ProductMasterId: productB.id, lengthMm: 2000, quantity: 5 },
            ],
        })

        // A2 confirmed: pieces 10, m2 12
        await createAndConfirmOrder({
            projectId: groupA.project.id,
            creatorId: groupA.creator.id,
            approverId: groupA.approver.id,
            adminId: groupA.admin.id,
            truckId: truckA.id,
            panelProductId: productB.id,
            items: [{ ProductMasterId: productB.id, lengthMm: 2000, quantity: 10 }],
        })

        // A3 non-confirmed: excluded by report
        await createTestOrder(
            {
                projectId: groupA.project.id,
                accountId: groupA.creator.id,
                truckId: truckA.id,
                panelProductId: productA.id,
            },
            {
                items: [{ ProductMasterId: productA.id, lengthMm: 3000, quantity: 7 }],
            }
        )

        // B1 confirmed: pieces 8, m2 14.4
        await createAndConfirmOrder({
            projectId: groupB.project.id,
            creatorId: groupB.creator.id,
            approverId: groupB.approver.id,
            adminId: groupB.admin.id,
            truckId: truckB.id,
            panelProductId: productC.id,
            items: [{ ProductMasterId: productC.id, lengthMm: 3000, quantity: 8 }],
        })

        seeded = {
            customerAId: groupA.customer.id,
            productAId: productA.id,
        }
    })

    it('should return accurate summary and only count order_confirmed', async () => {
        const result = await executeSummary({})

        expect(result.totalOrders).toBe(3)
        expect(result.totalPieces).toBe(33)
        expect(result.totalM2).toBeCloseTo(50.4, 2)
        expect(result.avgOrdersPerDay).toBe(0.1)
    })

    it('should apply CustomerId filter', async () => {
        const result = await executeSummary({
            CustomerId: seeded.customerAId,
        })

        expect(result.totalOrders).toBe(2)
        expect(result.totalPieces).toBe(25)
        expect(result.totalM2).toBeCloseTo(36, 2)
        expect(result.avgOrdersPerDay).toBe(0.06)
    })

    it('should apply ProductMasterId as order-level existence filter', async () => {
        const result = await executeSummary({
            ProductMasterId: seeded.productAId,
        })

        // Includes all panel items from matched order, not only filtered product rows.
        expect(result.totalOrders).toBe(1)
        expect(result.totalPieces).toBe(15)
        expect(result.totalM2).toBeCloseTo(24, 2)
        expect(result.avgOrdersPerDay).toBe(0.03)
    })

    it('should throw when date range is invalid', async () => {
        await expect(
            getOrderVolumeTrendSummaryUseCase.execute({
                dateFrom: '2026-02-01',
                dateTo: '2026-01-01',
            })
        ).rejects.toThrow()
    })
})
