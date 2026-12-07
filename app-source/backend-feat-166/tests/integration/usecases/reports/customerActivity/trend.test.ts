/**
 * Customer Activity Trend Integration Tests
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
import { getCustomerActivityTrendUseCase } from '../../../../../src/usecases/reports/customerActivity/GetCustomerActivityTrendUseCase'

let truckCounter = 0
let productCounter = 0

const setupOrderWithProduct = async (quantity: number, deliveryStartDate?: string, deliveryEndDate?: string) => {
    const customer = await createTestCustomer()
    const project = await createTestProject(customer.id)

    productCounter += 1
    const product = await createTestPanelProduct({ thicknessMm: 100 + productCounter })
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
            deliveryStartDate,
            deliveryEndDate,
        }
    )

    return { customer, project, product }
}

describe.skip('CustomerActivity Trend', () => {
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

        sharedPrimary = await setupOrderWithProduct(5)
        sharedSecondary = await setupOrderWithProduct(3)
    })

    it('should return monthly order counts', async () => {
        const result = await getCustomerActivityTrendUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
        })

        expect(result.length).toBe(1)
        expect(result[0].year).toBe(2026)
        expect(result[0].month).toBe(1)
        expect(result[0].value).toBe(2)
        expect(sharedSecondary.customer.id).not.toBe(sharedPrimary.customer.id)
    })

    it('should return zero bucket when no data in single month', async () => {
        const result = await getCustomerActivityTrendUseCase.execute({
            dateFrom: '2026-02-01',
            dateTo: '2026-02-28',
        })

        expect(result.length).toBe(1)
        expect(result[0].year).toBe(2026)
        expect(result[0].month).toBe(2)
        expect(result[0].value).toBe(0)
    })

    it('should return full monthly buckets and fill missing months with zero', async () => {
        await setupOrderWithProduct(5, '2026-03-01', '2026-03-01')

        const result = await getCustomerActivityTrendUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-03-31',
        })

        expect(result).toEqual([
            { year: 2026, month: 1, value: 0 },
            { year: 2026, month: 2, value: 0 },
            { year: 2026, month: 3, value: 1 },
        ])
    })

    it('should filter by CustomerId when provided', async () => {
        const result = await getCustomerActivityTrendUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            CustomerId: sharedPrimary.customer.id,
        })

        expect(result.length).toBe(1)
        expect(result[0].value).toBe(1)
    })

    it('should filter by ProductMasterId', async () => {
        const result = await getCustomerActivityTrendUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            ProductMasterId: sharedPrimary.product.id,
        })

        expect(result.length).toBe(1)
        expect(result[0].value).toBe(1)
    })

    it('should throw when date range is invalid', async () => {
        await expect(
            getCustomerActivityTrendUseCase.execute({
                dateFrom: '2026-02-01',
                dateTo: '2026-01-01',
            })
        ).rejects.toThrow()
    })
})
