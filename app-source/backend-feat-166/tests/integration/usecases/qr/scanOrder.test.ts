/**
 * Scan QR Order Integration Tests
 */
import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest'
import { scanQrOrderUseCase } from '../../../../src/usecases/qr'
import { qrController } from '../../../../src/controllers/api/QrController'
import {
    createTestCustomer,
    createTestProject,
    createTestCustomerAccount,
    createTestTruck,
    createTestPanelProduct,
    createTestSystemSetting,
    assignProductsToProject,
    createTestOrder,
} from '../../../fixtures'
import { cleanTablesAndReseed } from '../../../setup'

describe('ScanQrOrderUseCase', () => {
    let customer: { id: string }
    let project: { id: string }
    let account: { id: string }
    let truck: { id: string }
    let product: { id: string }

    const createOrderFixture = async () => {
        const orders = await createTestOrder(
            {
                projectId: project.id,
                accountId: account.id,
                truckId: truck.id,
                panelProductId: product.id,
            },
            {
                items: [{ ProductMasterId: product.id, lengthMm: 3000, quantity: 5 }],
            }
        )
        return orders[0]
    }

    beforeAll(async () => {
        await cleanTablesAndReseed(
            'tb_delivery_blackout',
            'tb_system_setting',
            'tb_order_item',
            'tb_order_status_log',
            'tb_order',
            'tb_notification',
            'tb_project_account',
            'tb_account',
            'tb_project_allowed_product',
            'tb_project',
            'tb_customer',
            'tb_truck',
            'tb_product_master'
        )

        await createTestSystemSetting({
            key: 'delivery.leadTimeDays',
            value: '7',
            valueType: 'INT',
            status: 'ACTIVE',
        })

        customer = await createTestCustomer()
        project = await createTestProject(customer.id)
        account = await createTestCustomerAccount(customer.id, { ProjectIds: [project.id] })
        truck = await createTestTruck()
        product = await createTestPanelProduct()
        await assignProductsToProject(project.id, [product.id])
    })

    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_order_item',
            'tb_order_status_log',
            'tb_order',
            'tb_notification'
        )
    })

    it('should return order details with project, customer, and items when code exists', async () => {
        // Arrange
        const order = await createOrderFixture()

        // Act
        const result = await scanQrOrderUseCase.execute({ code: order.orderCode })

        // Assert
        expect(result.id).toBe(order.id)
        expect(result.orderCode).toBe(order.orderCode)
        expect(result.orderCode).toMatch(new RegExp(`^${project.code}/\\d{4}/\\d{2}/\\d{6}$`))
        expect(result.Project.id).toBe(project.id)
        expect(result.Project.CustomerId).toBe(customer.id)
        expect(result.Customer.id).toBe(customer.id)
        expect(result.Items.length).toBe(1)
        expect(result.Items[0].qtyOut).toBe(5)
        expect(result.Items[0].status).toBe('FULFILLED')
        expect(result.Items[0].ItemCode).toBeTruthy()
    })

    // it('should set item status based on qtyOut vs quantity', async () => {
    //     // Arrange
    //     const customer = await createTestCustomer()
    //     const project = await createTestProject(customer.id)
    //     const account = await createTestCustomerAccount(customer.id, { ProjectIds: [project.id] })
    //     const truck = await createTestTruck()
    //     const product = await createTestPanelProduct()

    //     await assignProductsToProject(project.id, [product.id])

    //     const orders = await createTestOrder(
    //         {
    //             projectId: project.id,
    //             accountId: account.id,
    //             truckId: truck.id,
    //             panelProductId: product.id,
    //         },
    //         {
    //             items: [{ ProductMasterId: product.id, lengthMm: 3000, quantity: 5 }],
    //         }
    //     )

    //     const order = orders[0]

    //     // Act
    //     const result = await scanQrOrderUseCase.execute({ code: order.orderCode })

    //     // Assert
    //     const item = result.Items[0]
    //     const expectedStatus = item.qtyOut >= item.quantity ? 'FULFILLED' : 'PENDING'
    //     expect(item.status).toBe(expectedStatus)
    // })

    it('should throw "Order not found" when code does not exist', async () => {
        await expect(
            scanQrOrderUseCase.execute({ code: 'INVALID-CODE' })
        ).rejects.toThrow('Order not found')
    })

    it('should throw validation error when code is empty', async () => {
        await expect(
            scanQrOrderUseCase.execute({ code: '' })
        ).rejects.toThrow()
    })

    it('should generate order QR SVG from query code containing slash', async () => {
        const order = await createOrderFixture()
        const req = {
            params: { type: 'order' },
            query: { code: order.orderCode },
        } as any
        const res = {
            set: vi.fn().mockReturnThis(),
            send: vi.fn(),
        } as any

        await qrController.generateSvgFromQuery(req, res, vi.fn())

        expect(res.set).toHaveBeenCalledWith('Content-Type', 'image/svg+xml')
        expect(res.set).toHaveBeenCalledWith('Cache-Control', 'public, max-age=3600')
        expect(res.send).toHaveBeenCalledWith(expect.stringContaining('<svg'))
    })
})
