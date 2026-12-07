/**
 * Customer Activity Summary Integration Tests
 */
import { beforeAll, describe, it, expect } from 'vitest'
import { cleanTablesAndReseed } from '../../../../setup'
import { ORDER } from '../../../../../src/constants/AppConstants'
import {
    createTestCustomer,
    createTestProject,
    createTestPanelProduct,
    createTestTruck,
    createTestInternalAccount,
    assignProductsToProject,
    createTestOrder,
} from '../../../../fixtures'
import { getCustomerActivitySummaryUseCase } from '../../../../../src/usecases/reports/customerActivity/GetCustomerActivitySummaryUseCase'

let truckCounter = 0
let productCounter = 0

const setupOrderWithProduct = async (quantity: number, productOverrides: Parameters<typeof createTestPanelProduct>[0] = {}) => {
    const customer = await createTestCustomer()
    const project = await createTestProject(customer.id)
    productCounter += 1
    const product = await createTestPanelProduct({
        thicknessMm: 100 + productCounter,
        ...productOverrides,
    })
    await assignProductsToProject(project.id, [product.id])

    truckCounter += 1
    const truck = await createTestTruck({ maxLoadTon: 10 + truckCounter })
    const account = await createTestInternalAccount()

    await createTestOrder(
        {
            projectId: project.id,
            accountId: account.id,
            truckId: truck.id,
            panelProductId: product.id,
        },
        {
            items: [{ ProductMasterId: product.id, lengthMm: 3000, quantity }],
        }
    )

    const widthMm = productOverrides.widthMm ?? 600
    return { customer, project, product, widthMm }
}

describe.skip('CustomerActivity Summary', () => {
    let sharedPrimary: Awaited<ReturnType<typeof setupOrderWithProduct>>
    let sharedSecondary: Awaited<ReturnType<typeof setupOrderWithProduct>>

    beforeAll(async () => {
        truckCounter = 0
        productCounter = 0
        await cleanTablesAndReseed(
            'tb_order_item',
            'tb_order_status_log',
            'tb_order',
            'tb_notification',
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
        sharedPrimary = await setupOrderWithProduct(10)
        sharedSecondary = await setupOrderWithProduct(2)

        // Add another order for the same shared customer/project to make avgOrdersPerCustomer != 1
        truckCounter += 1
        const extraTruck = await createTestTruck({ maxLoadTon: 10 + truckCounter })
        const extraAccount = await createTestInternalAccount()
        await createTestOrder(
            {
                projectId: sharedPrimary.project.id,
                accountId: extraAccount.id,
                truckId: extraTruck.id,
                panelProductId: sharedPrimary.product.id,
            },
            {
                items: [{ ProductMasterId: sharedPrimary.product.id, lengthMm: 3000, quantity: 5 }],
            }
        )
    })

    it('should return summary with data', async () => {
        const { customer, widthMm } = sharedPrimary

        const result = await getCustomerActivitySummaryUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
        })

        expect(result.totalActiveCustomers).toBeGreaterThan(0)
        expect(result.topCustomerByM2).not.toBeNull()
        expect(result.avgOrdersPerCustomer).toBeGreaterThanOrEqual(1)

        const expectedM2 = (widthMm / 1000) * (3000 / 1000) * (10 + 5)
        expect(result.topCustomerByM2?.id).toBe(customer.id)
        expect(result.topCustomerByM2?.totalM2).toBeCloseTo(expectedM2, 2)
        expect(result.totalActiveCustomers).toBe(2)
        expect(result.avgOrdersPerCustomer).toBe(1.5)
        expect(sharedSecondary.customer.id).not.toBe(sharedPrimary.customer.id)
    })

    it('should return zeros when no data', async () => {
        const result = await getCustomerActivitySummaryUseCase.execute({
            dateFrom: '2026-02-01',
            dateTo: '2026-02-28',
        })

        expect(result.totalActiveCustomers).toBe(0)
        expect(result.topCustomerByM2).toBeNull()
        expect(result.avgOrdersPerCustomer).toBe(0)
    })

    it('should filter by ProductMasterId', async () => {
        const result = await getCustomerActivitySummaryUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            ProductMasterId: sharedPrimary.product.id,
        })

        expect(result.totalActiveCustomers).toBe(1)
        expect(result.topCustomerByM2?.id).toBe(sharedPrimary.customer.id)
    })

    it('should filter by status', async () => {
        const { Order: OrderModel } = (global as any).DB_PRIMARY
        await OrderModel.update(
            { status: ORDER.STATUS.ORDER_CONFIRMED },
            { where: { ProjectId: sharedSecondary.project.id } }
        )

        const result = await getCustomerActivitySummaryUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            status: 'order_created',
        })

        expect(result.totalActiveCustomers).toBe(1)
    })

    it('should throw when date range is invalid', async () => {
        await expect(
            getCustomerActivitySummaryUseCase.execute({
                dateFrom: '2026-02-01',
                dateTo: '2026-01-01',
            })
        ).rejects.toThrow()
    })
})
