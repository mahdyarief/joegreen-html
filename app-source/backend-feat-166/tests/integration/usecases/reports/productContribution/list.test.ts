/**
 * Product Contribution List Integration Tests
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
import { listProductContributionUseCase } from '../../../../../src/usecases/reports/productContribution/ListProductContributionUseCase'

let productCounter = 0
let truckCounter = 0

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
                { ProductMasterId: productA.id, lengthMm: 3000, quantity: 10 }, // pieces 10
                { ProductMasterId: productB.id, lengthMm: 2000, quantity: 5 },  // pieces 5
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

    return { customer, productA, productB, nameA, nameB }
}

describe.skip('ProductContribution List', () => {
    let sharedPrimary: Awaited<ReturnType<typeof setupConfirmedOrder>>
    let sharedSecondary: Awaited<ReturnType<typeof setupConfirmedOrder>>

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
        sharedSecondary = await setupConfirmedOrder()
    })

    it('should return list with accurate totals and contribution percentage', async () => {
        const { customer } = sharedPrimary
        const result = await listProductContributionUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            metric: 'pieces',
            page: 1,
            pageSize: 10,
            CustomerId: customer.id,
        })

        expect(result.count).toBe(2)
        expect(result.records.length).toBe(2)

        const first = result.records[0]
        const second = result.records[1]

        expect(first.totalPieces + second.totalPieces).toBe(15)
        expect(first.contributionPercentage + second.contributionPercentage).toBeCloseTo(100, 2)

        // Top by pieces should be 10
        expect(first.totalPieces).toBe(10)
        expect(first.contributionPercentage).toBeCloseTo(66.67, 2)
        expect(second.totalPieces).toBe(5)
        expect(second.contributionPercentage).toBeCloseTo(33.33, 2)
    })

    it('should sort by totalM2 DESC', async () => {
        const { customer } = sharedPrimary
        const result = await listProductContributionUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            metric: 'm2',
            page: 1,
            pageSize: 10,
            sortBy: 'totalM2',
            sortOrder: 'DESC',
            CustomerId: customer.id,
        })

        expect(result.records.length).toBe(2)
        expect(result.records[0].totalM2).toBeGreaterThan(result.records[1].totalM2)
    })

    it('should filter by CustomerId', async () => {
        const { customer } = sharedPrimary
        // Ensure we really have another customer dataset in the shared baseline.
        expect(sharedSecondary.customer.id).not.toBe(customer.id)

        const result = await listProductContributionUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            metric: 'pieces',
            page: 1,
            pageSize: 10,
            CustomerId: customer.id,
        })

        expect(result.count).toBe(2)
        expect(result.records.length).toBe(2)
    })

    it('should throw when date range is invalid', async () => {
        await expect(
            listProductContributionUseCase.execute({
                dateFrom: '2026-02-01',
                dateTo: '2026-01-01',
                metric: 'pieces',
                page: 1,
                pageSize: 10,
            })
        ).rejects.toThrow()
    })
})
