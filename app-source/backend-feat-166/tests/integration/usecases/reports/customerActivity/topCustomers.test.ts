/**
 * Customer Activity Top Customers Integration Tests
 */
import { beforeAll, describe, it, expect } from 'vitest'
import { cleanTablesAndReseed } from '../../../../setup'
import {
    createTestCustomer,
    createTestProject,
    createTestPanelProduct,
    createTestTruck,
    createTestInternalAccount,
    assignProductsToProject,
    createTestOrder,
} from '../../../../fixtures'
import { getCustomerActivityTopCustomersUseCase } from '../../../../../src/usecases/reports/customerActivity/GetCustomerActivityTopCustomersUseCase'

let truckCounter = 0
let productCounter = 0

const setupOrderWithProduct = async (quantity: number) => {
    const customer = await createTestCustomer()
    const project = await createTestProject(customer.id)

    productCounter += 1
    const product = await createTestPanelProduct({ thicknessMm: 100 + productCounter, widthMm: 600 })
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

    return { customer, project, product, widthMm: 600 }
}

describe.skip('CustomerActivity Top Customers', () => {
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
    })

    it('should return top customers by m2', async () => {
        const first = sharedPrimary

        const result = await getCustomerActivityTopCustomersUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            metric: 'm2',
        })

        expect(result.length).toBeGreaterThan(0)
        expect(result[0].id).toBe(first.customer.id)
        const expectedM2 = (first.widthMm / 1000) * (3000 / 1000) * 10
        expect(result[0].value).toBeCloseTo(expectedM2, 2)
        expect(sharedSecondary.customer.id).not.toBe(sharedPrimary.customer.id)
    })

    it('should return top customers by pieces', async () => {
        const first = sharedPrimary

        const result = await getCustomerActivityTopCustomersUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            metric: 'pieces',
        })

        expect(result.length).toBeGreaterThan(0)
        expect(result[0].id).toBe(first.customer.id)
        expect(result[0].value).toBe(10)
    })

    it('should filter by ProductMasterId', async () => {
        const first = sharedPrimary

        const result = await getCustomerActivityTopCustomersUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            metric: 'm2',
            ProductMasterId: first.product.id,
        })

        expect(result.length).toBe(1)
        expect(result[0].id).toBe(first.customer.id)
    })

    it('should throw when date range is invalid', async () => {
        await expect(
            getCustomerActivityTopCustomersUseCase.execute({
                dateFrom: '2026-02-01',
                dateTo: '2026-01-01',
                metric: 'm2',
            })
        ).rejects.toThrow()
    })
})
