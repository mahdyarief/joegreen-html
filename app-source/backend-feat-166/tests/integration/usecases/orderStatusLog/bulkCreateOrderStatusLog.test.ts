/**
 * BulkCreateOrderStatusLog Integration Tests
 */
import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll } from 'vitest'
import { trackBackgroundEffects } from '../../../mocks/TrackBackgroundEffects'
import { bulkCreateOrderStatusLogUseCase } from '../../../../src/usecases/orderStatusLog'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestProject,
    createTestPanelProduct,
    createTestTruck,
    createTestOrder,
    createTestSystemSetting,
    assignProductsToProject,
    ROLE_ID,
} from '../../../fixtures'
import { ORDER } from '../../../../src/constants/AppConstants'

describe('BulkCreateOrderStatusLog', () => {
    let customer: { id: string }
    let project: { id: string }
    let customerAccount: { id: string }
    let truck: { id: string }
    let panelProduct: { id: string }
    let order: { id: number }
    let effects: ReturnType<typeof trackBackgroundEffects>

    beforeAll(async () => {
        effects = trackBackgroundEffects()
        await cleanTablesAndReseed(
            'tb_delivery_blackout',
            'tb_system_setting',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_project_allowed_product',
            'tb_project_account',
            'tb_account',
            'tb_project',
            'tb_customer',
            'tb_truck',
            'tb_product_master',
            'tb_sequence'
        )

        await createTestSystemSetting({
            key: 'delivery.leadTimeDays',
            value: '7',
            valueType: 'INT',
            status: 'ACTIVE',
        })

        customer = await createTestCustomer()
        project = await createTestProject(customer.id)
        customerAccount = await createTestCustomerAccount(customer.id, {
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project.id],
        })
        truck = await createTestTruck()
        panelProduct = await createTestPanelProduct()
        await assignProductsToProject(project.id, [panelProduct.id])
    })

    afterEach(async () => { await effects?.drain() })
    afterAll(() => effects?.restore())

    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_order_status_log',
            'tb_order_item',
            'tb_order'
        )

        order = (await createTestOrder({
            projectId: project.id,
            accountId: customerAccount.id,
            truckId: truck.id,
            panelProductId: panelProduct.id,
        }))[0]
        await effects.drain()
    })

    it('should bulk create status logs with auto note', async () => {
        await bulkCreateOrderStatusLogUseCase.execute({
            orders: [{ id: order.id }],
            fromStatus: ORDER.STATUS.ORDER_SENT,
            toStatus: ORDER.STATUS.ORDER_CONFIRMED,
            actionByAccountId: customerAccount.id,
            actorRole: 'Admin',
        })

        const { OrderStatusLog } = (global as any).DB_PRIMARY
        const logs = await OrderStatusLog.findAll({
            where: { OrderId: order.id },
            order: [['id', 'DESC']],
        })

        expect(logs[0].toStatus).toBe(ORDER.STATUS.ORDER_CONFIRMED)
        expect(logs[0].note).toBe('Confirmed by Admin')
    })

    it('should require note for rejection statuses', async () => {
        await expect(
            bulkCreateOrderStatusLogUseCase.execute({
                orders: [{ id: order.id }],
                fromStatus: ORDER.STATUS.ORDER_CREATED,
                toStatus: ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER,
                actionByAccountId: customerAccount.id,
                actorRole: 'CustomerApprover',
            })
        ).rejects.toThrow()
    })
})
