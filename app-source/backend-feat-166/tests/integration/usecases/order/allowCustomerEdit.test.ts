/** AllowCustomerEdit rejection and side-effect integration coverage. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { trackBackgroundEffects } from '../../../mocks/TrackBackgroundEffects'
import { allowCustomerEditUseCase } from '../../../../src/usecases/order/AllowCustomerEditUseCase'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestPanelProduct,
    createTestProject,
    createTestSystemSetting,
    createTestOrder,
    createTestTruck,
    assignProductsToProject,
    ROLE_ID,
} from '../../../fixtures'
import { ORDER } from '../../../../src/constants/AppConstants'
import { langHelper } from '../../../../src/helpers/LangHelper'
import { mockEmailService } from '../../../mocks/MockEmailService'

describe('AllowCustomerEdit', () => {
    let customer: { id: string }
    let project: { id: string }
    let customerAccount: { id: string }
    let adminAccount: { id: string }
    let truck: { id: string }
    let panelProduct: { id: string }
    let order: { id: number; orderCode: string }
    let effects: ReturnType<typeof trackBackgroundEffects>

    afterEach(async () => { await effects?.drain() })
    afterAll(() => effects?.restore())
    /** Seed confirmed eligibility directly without invoking BC or opening an allowance through the rejected action. */
    const createConfirmedOrder = async () => {
        const created = (
            await createTestOrder({
                projectId: project.id,
                accountId: customerAccount.id,
                truckId: truck.id,
                panelProductId: panelProduct.id,
            })
        )[0]

        const { Order } = (global as any).DB_PRIMARY
        await Order.update(
            {
                status: ORDER.STATUS.ORDER_CONFIRMED,
                isCustomerEditAllowed: false,
                customerEditAllowedByAccountId: null,
            },
            { where: { id: created.id } }
        )

        return created
    }

    beforeAll(async () => {
        effects = trackBackgroundEffects()
        await cleanTablesAndReseed(
            'tb_notification',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_system_setting',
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
        const creatorEmail = `creator-${Date.now()}@example.com`
        customerAccount = await createTestCustomerAccount(customer.id, {
            email: creatorEmail,
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project.id],
        })
        adminAccount = await createTestInternalAccount({
            RoleId: ROLE_ID.ADMIN,
            fullName: 'Test Admin',
        })
        truck = await createTestTruck()
        panelProduct = await createTestPanelProduct()
        await assignProductsToProject(project.id, [panelProduct.id])
    })

    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_notification',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order'
        )

        order = await createConfirmedOrder()
        await effects.drain()
        mockEmailService.sendTemplate.mockClear()
    })

    it('rejects confirmed orders without opening an allowance or producing side effects', async () => {
        const { Order, OrderStatusLog } = DB_PRIMARY
        const where = { OrderId: order.id }
        const before = await OrderStatusLog.count({ where })

        await expect(allowCustomerEditUseCase.execute({
            orderId: order.id, roleId: ROLE_ID.ADMIN, userId: adminAccount.id, actorRole: 'Admin',
        })).rejects.toMatchObject({ num: 400, message: langHelper.t('OrderNotEditable') })

        expect(await Order.findByPk(order.id)).toMatchObject({
            status: ORDER.STATUS.ORDER_CONFIRMED,
            isCustomerEditAllowed: false,
            customerEditAllowedByAccountId: null,
        })
        expect(await OrderStatusLog.count({ where })).toBe(before)
        await effects.drain()
        expect(mockEmailService.sendTemplate).not.toHaveBeenCalled()
    })
    it('should reject when order status is not confirmed', async () => {
        const { Order } = (global as any).DB_PRIMARY
        await Order.update(
            { status: ORDER.STATUS.ORDER_CREATED },
            { where: { id: order.id } }
        )

        await expect(
            allowCustomerEditUseCase.execute({
                orderId: order.id,
                roleId: ROLE_ID.ADMIN,
                userId: adminAccount.id,
                actorRole: 'Admin',
            })
        ).rejects.toThrow()
    })

    it('should reject when confirmed order is already unlocked', async () => {
        const { Order } = (global as any).DB_PRIMARY
        await Order.update(
            {
                isCustomerEditAllowed: true,
                customerEditAllowedByAccountId: adminAccount.id,
            },
            { where: { id: order.id } }
        )

        await expect(
            allowCustomerEditUseCase.execute({
                orderId: order.id,
                roleId: ROLE_ID.ADMIN,
                userId: adminAccount.id,
                actorRole: 'Admin',
            })
        ).rejects.toThrow()
    })

    it('should reject when caller lacks allow_customer_edit permission', async () => {
        await expect(
            allowCustomerEditUseCase.execute({
                orderId: order.id,
                roleId: ROLE_ID.CUSTOMER_CREATOR,
                userId: customerAccount.id,
                actorRole: 'Customer Creator',
            })
        ).rejects.toThrow()
    })
})
