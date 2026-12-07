/**
 * Product Contribution Summary Integration Tests
 */
import { beforeAll, describe, it, expect } from 'vitest'
import { cleanTablesAndReseed } from '../../../../setup'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestProject,
    createTestPanelProduct,
    createTestTruck,
    assignProductsToProject,
    createTestOrder,
    ROLE_ID,
} from '../../../../fixtures'
import { customerApprovalUseCase } from '../../../../../src/usecases/order/flow/CustomerApprovalUseCase'
import { adminApprovalUseCase } from '../../../../../src/usecases/order/flow/AdminApprovalUseCase'
import { ORDER } from '../../../../../src/constants/AppConstants'
import { getProductContributionSummaryUseCase } from '../../../../../src/usecases/reports/productContribution/GetProductContributionSummaryUseCase'

let productCounter = 0

let truckCounter = 0
const getDb = () => (global as any).DB_PRIMARY

const setupConfirmedOrder = async () => {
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

    productCounter += 1
    const nameA = `Panel A ${productCounter}`
    const productA = await createTestPanelProduct({ name: nameA, widthMm: 600, thicknessMm: 100 + productCounter })
    productCounter += 1
    const nameB = `Panel B ${productCounter}`
    const productB = await createTestPanelProduct({ name: nameB, widthMm: 600, thicknessMm: 100 + productCounter })
    await assignProductsToProject(project.id, [productA.id, productB.id])

    truckCounter += 1
    const truck = await createTestTruck({ maxLoadTon: 10 + truckCounter })

    const createdOrder = (await createTestOrder(
        {
            projectId: project.id,
            accountId: creator.id,
            truckId: truck.id,
            panelProductId: productA.id,
        },
        {
            items: [
                { ProductMasterId: productA.id, lengthMm: 3000, quantity: 10 }, // m2 = 18
                { ProductMasterId: productB.id, lengthMm: 2000, quantity: 5 },  // m2 = 6
            ],
        }
    ))[0]

    await customerApprovalUseCase.execute({
        orderId: createdOrder.id,
        roleId: ROLE_ID.CUSTOMER_APPROVER,
        userId: approver.id,
        actorRole: ORDER.ACTOR_ROLE.CUSTOMER_APPROVER,
        activeProjectId: project.id,
        data: { action: 'approve' },
    })

    await adminApprovalUseCase.execute({
        orderId: createdOrder.id,
        roleId: ROLE_ID.ADMIN,
        userId: admin.id,
        actorRole: ORDER.ACTOR_ROLE.ADMIN,
        data: { action: 'approve' },
    })

    return { customer, project, productA, productB, nameA, nameB, orderId: createdOrder.id }
}

describe.skip('ProductContribution Summary', () => {
    let sharedPrimary: Awaited<ReturnType<typeof setupConfirmedOrder>>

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
        sharedPrimary = await setupConfirmedOrder()
    })

    it('should return accurate totals and top products', async () => {
        const { nameA } = sharedPrimary

        const result = await getProductContributionSummaryUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
        })

        expect(result.totalProductsOrdered).toBe(2)
        expect(result.topProductByM2?.productName).toBe(nameA)
        expect(result.topProductByPieces?.productName).toBe(nameA)
    })

    it('should return zeros when no data', async () => {
        const result = await getProductContributionSummaryUseCase.execute({
            dateFrom: '2026-02-01',
            dateTo: '2026-02-28',
        })

        expect(result.totalProductsOrdered).toBe(0)
        expect(result.topProductByM2).toBeNull()
        expect(result.topProductByPieces).toBeNull()
    })

    it('should filter by CustomerId', async () => {
        const { customer } = sharedPrimary

        const result = await getProductContributionSummaryUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            CustomerId: customer.id,
        })

        expect(result.totalProductsOrdered).toBe(2)
    })

    it('should filter by date range', async () => {
        const isolated = await setupConfirmedOrder()

        const { Order } = getDb()
        await Order.update(
            { createdAt: new Date('2026-02-10T00:00:00Z') },
            { where: { id: isolated.orderId } }
        )

        const result = await getProductContributionSummaryUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            CustomerId: isolated.customer.id,
        })

        expect(result.totalProductsOrdered).toBe(0)
        expect(result.topProductByM2).toBeNull()
        expect(result.topProductByPieces).toBeNull()
    })
})
