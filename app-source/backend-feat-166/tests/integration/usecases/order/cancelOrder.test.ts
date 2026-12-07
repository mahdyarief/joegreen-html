/**
 * CancelOrder Integration Tests
 * Focused on the order-cancel workflow itself.
 *
 * Replacement-claim cascade outcomes are covered in
 * cancelOrderReplacementClaimImpact.test.ts to avoid duplicate heavy setup.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { trackBackgroundEffects } from '../../../mocks/TrackBackgroundEffects'
import { cleanTables, cleanTablesAndReseed } from '../../../setup'
import {
    assignProductsToProject,
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestOrder,
    createTestPanelProduct,
    createTestProject,
    createTestSystemSetting,
    createTestTruck,
    ROLE_ID,
} from '../../../fixtures'
import { cancelOrderUseCase } from '../../../../src/usecases/order/CancelOrderUseCase'
import { ORDER } from '../../../../src/constants/AppConstants'
import { langHelper } from '../../../../src/helpers/LangHelper'

describe.sequential('CancelOrderUseCase', () => {
    let customer: { id: string }
    let project: { id: string }
    let customerAccount: { id: string }
    let adminAccount: { id: string }
    let truck: { id: string }
    let panelProduct: { id: string }
    let effects: ReturnType<typeof trackBackgroundEffects>

    const getDb = () => (global as any).DB_PRIMARY

    const createBaseOrder = async (status: string = ORDER.STATUS.ORDER_CREATED) => {
        const created = (
            await createTestOrder({
                projectId: project.id,
                accountId: customerAccount.id,
                truckId: truck.id,
                panelProductId: panelProduct.id,
            })
        )[0]

        const { Order, OrderItem } = getDb()
        await Order.update(
            {
                status,
                ...(status === ORDER.STATUS.ORDER_CONFIRMED && {
                    isCustomerEditAllowed: true,
                    customerEditAllowedByAccountId: adminAccount.id,
                }),
            },
            { where: { id: created.id } }
        )

        const orderItems = await OrderItem.findAll({
            where: { OrderId: created.id },
            attributes: ['id'],
            order: [['createdAt', 'ASC']],
        })

        return {
            ...created,
            firstOrderItemId: orderItems[0].id,
        }
    }

    beforeAll(async () => {
        effects = trackBackgroundEffects()
        await cleanTablesAndReseed(
            'tb_order_replacement_claim_item_photo',
            'tb_order_replacement_claim_item',
            'tb_order_replacement_claim',
            'tb_order_change_log',
            'tb_bc_so_staging_entry_logs',
            'tb_bc_integration_outbox',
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
        customerAccount = await createTestCustomerAccount(customer.id, {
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

    afterEach(async () => { await effects?.drain() })
    afterAll(() => effects?.restore())

    beforeEach(async () => {
        await cleanTables(
            'tb_order_replacement_claim_item_photo',
            'tb_order_replacement_claim_item',
            'tb_order_replacement_claim',
            'tb_order_change_log',
            'tb_bc_so_staging_entry_logs',
            'tb_bc_integration_outbox',
            'tb_notification',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order'
        )
    })

    it('allows internal admin to cancel an eligible order and write an order log', async () => {
        const order = await createBaseOrder(ORDER.STATUS.ORDER_SENT)

        const result = await cancelOrderUseCase.execute({
            orderId: order.id,
            roleId: ROLE_ID.ADMIN,
            userId: adminAccount.id,
            actorRole: 'Admin',
        })

        expect(result.id).toBe(order.id)
        expect(result.status).toBe(ORDER.STATUS.ORDER_CANCELLED)

        const { Order, OrderStatusLog } = getDb()
        const savedOrder = await Order.findByPk(order.id)
        expect(savedOrder.status).toBe(ORDER.STATUS.ORDER_CANCELLED)
        expect(savedOrder.isCustomerEditAllowed).toBe(false)
        expect(savedOrder.customerEditAllowedByAccountId).toBeNull()

        const latestLog = await OrderStatusLog.findOne({
            where: { OrderId: order.id },
            order: [['id', 'DESC']],
        })
        expect(latestLog.fromStatus).toBe(ORDER.STATUS.ORDER_SENT)
        expect(latestLog.toStatus).toBe(ORDER.STATUS.ORDER_CANCELLED)
        expect(latestLog.note).toBe('Cancelled by Admin')
    })

    it('should reject cancel attempts without order.order.cancel permission', async () => {
        const order = await createBaseOrder(ORDER.STATUS.ORDER_CONFIRMED)

        await expect(
            cancelOrderUseCase.execute({
                orderId: order.id,
                roleId: ROLE_ID.CUSTOMER_CREATOR,
                userId: customerAccount.id,
                actorRole: 'Customer Creator',
            })
        ).rejects.toMatchObject({ num: 403 })
    })

    it('should reject duplicate cancel attempts for already cancelled orders', async () => {
        const order = await createBaseOrder(ORDER.STATUS.ORDER_CANCELLED)

        await expect(
            cancelOrderUseCase.execute({
                orderId: order.id,
                roleId: ROLE_ID.ADMIN,
                userId: adminAccount.id,
                actorRole: 'Admin',
            })
        ).rejects.toThrow()
    })

    /** Keep action permission fixed while independently varying the trusted account audience. */
    const cancelAsAdmin = (orderId: number, customerId?: string) => cancelOrderUseCase.execute({
        orderId, roleId: ROLE_ID.ADMIN, userId: adminAccount.id, actorRole: 'Admin', customerId,
    })

    it('rejects an external actor with the cancel permission', async () => {
        const order = await createBaseOrder()
        await expect(cancelAsAdmin(order.id, customer.id)).rejects.toMatchObject({
            num: 403, message: langHelper.t('AccessDenied'),
        })
    })

    it.each([
        ['confirmed', 'OrderConfirmedCancellationBlocked'],
        ['FAILED', 'OrderBcHistoryCancellationBlocked'],
        ['SUCCESS', 'OrderBcHistoryCancellationBlocked'],
        ['CANCELLED', 'OrderBcHistoryCancellationBlocked'],
        ['PROCESSING', 'OrderBcSoStagingOutboxProcessing'],
        ['allocated', 'OrderProductionAllocationCancellationBlocked'],
    ])('rejects cancellation for %s and preserves the order, items and logs', async (condition, key) => {
        const status = condition === 'confirmed' ? ORDER.STATUS.ORDER_CONFIRMED : ORDER.STATUS.ORDER_SENT
        const order = await createBaseOrder(status)
        const { Order, OrderItem, OrderStatusLog, BcIntegrationOutbox } = getDb()
        if (condition === 'allocated') {
            await OrderItem.update({ qtyProductionPlanned: 1 }, { where: { id: order.firstOrderItemId } })
        } else if (condition !== 'confirmed') {
            await BcIntegrationOutbox.create({
                flowType: 'SO_STAGING', sourceType: 'ORDER', sourceId: String(order.id),
                idempotencyKey: `SO_STAGING:ORDER:${order.id}`, requestPayload: {}, status: condition,
            })
        }
        const before = (await Order.findByPk(order.id)).toJSON()
        const itemBefore = (await OrderItem.findByPk(order.firstOrderItemId)).toJSON()
        const where = { OrderId: order.id }
        const logCount = await OrderStatusLog.count({ where })

        await expect(cancelAsAdmin(order.id)).rejects.toMatchObject({ num: 400, message: langHelper.t(key) })
        expect((await Order.findByPk(order.id)).toJSON()).toEqual(before)
        expect((await OrderItem.findByPk(order.firstOrderItemId)).toJSON()).toEqual(itemBefore)
        expect(await OrderStatusLog.count({ where })).toBe(logCount)
    })

    it('rolls back cancellation if writing its audit log fails', async () => {
        const order = await createBaseOrder(ORDER.STATUS.ORDER_SENT)
        await effects.drain()
        const { Order, OrderStatusLog } = DB_PRIMARY
        const logCount = await OrderStatusLog.count({ where: { OrderId: order.id } })
        const logWrite = vi.spyOn(OrderStatusLog, 'create').mockRejectedValueOnce(new Error('Audit write failed'))
        try {
            await expect(cancelAsAdmin(order.id)).rejects.toThrow('Audit write failed')
            expect((await Order.findByPk(order.id))?.status).toBe(ORDER.STATUS.ORDER_SENT)
            expect(await OrderStatusLog.count({ where: { OrderId: order.id } })).toBe(logCount)
        } finally {
            logWrite.mockRestore()
        }
    })

    it('commits only one cancellation when two requests target the same SO', async () => {
        const order = await createBaseOrder(ORDER.STATUS.ORDER_SENT)
        const outcomes = await Promise.allSettled([cancelAsAdmin(order.id), cancelAsAdmin(order.id)])
        expect(outcomes.filter(outcome => outcome.status === 'fulfilled')).toHaveLength(1)
        expect(outcomes.find(outcome => outcome.status === 'rejected')).toMatchObject({
            reason: { num: 400, message: langHelper.t('OrderAlreadyCancelled') },
        })
        expect(await DB_PRIMARY.OrderStatusLog.count({ where: {
            OrderId: order.id, toStatus: ORDER.STATUS.ORDER_CANCELLED,
        } })).toBe(1)
    })
})
