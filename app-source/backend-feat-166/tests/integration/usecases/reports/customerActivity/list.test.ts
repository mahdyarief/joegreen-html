/**
 * Customer Activity List Integration Tests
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
import { listCustomerActivityUseCase } from '../../../../../src/usecases/reports/customerActivity/ListCustomerActivityUseCase'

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

describe.skip('CustomerActivity List', () => {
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
        sharedPrimary = await setupOrderWithProduct(4)
        sharedSecondary = await setupOrderWithProduct(1)
    })

    it('should return paginated list with activity status', async () => {
        const result = await listCustomerActivityUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            page: 1,
            pageSize: 10,
        })

        expect(result.count).toBe(2)
        expect(result.records.length).toBe(2)
        expect(['ACTIVE', 'AT_RISK']).toContain(result.records[0].activityStatus)
    })

    it('should sort by totalM2 DESC', async () => {
        const result = await listCustomerActivityUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            page: 1,
            pageSize: 10,
            sortBy: 'totalM2',
            sortOrder: 'DESC',
        })

        expect(result.records[0].id).toBe(sharedPrimary.customer.id)
    })

    it('should filter by ProductMasterId', async () => {
        const result = await listCustomerActivityUseCase.execute({
            dateFrom: '2026-01-01',
            dateTo: '2026-01-31',
            page: 1,
            pageSize: 10,
            ProductMasterId: sharedPrimary.product.id,
        })

        expect(result.count).toBe(1)
        expect(result.records[0].id).toBe(sharedPrimary.customer.id)
        expect(sharedSecondary.customer.id).not.toBe(sharedPrimary.customer.id)
    })

    it('should throw when date range is invalid', async () => {
        await expect(
            listCustomerActivityUseCase.execute({
                dateFrom: '2026-02-01',
                dateTo: '2026-01-01',
                page: 1,
                pageSize: 10,
            })
        ).rejects.toThrow()
    })
})
