/**
 * CancelOrderReplacementClaimImpact Integration Tests
 * Focuses on replacement-claim outcomes after parent order cancel.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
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
import { createOrderReplacementClaimUseCase } from '../../../../src/usecases/orderReplacementClaim/CreateOrderReplacementClaimUseCase'
import { approveOrderReplacementClaimUseCase } from '../../../../src/usecases/orderReplacementClaim/ApproveOrderReplacementClaimUseCase'
import { cancelOrderUseCase } from '../../../../src/usecases/order/CancelOrderUseCase'
import { ORDER, ORDER_REPLACEMENT_CLAIM } from '../../../../src/constants/AppConstants'

describe.sequential('CancelOrderReplacementClaimImpact', () => {
    let customer: { id: string }
    let project: { id: string }
    let customerAccount: { id: string }
    let adminAccount: { id: string }
    let truck: { id: string }
    let panelProduct: { id: string }
    let effects: ReturnType<typeof trackBackgroundEffects>

    const getDb = () => (global as any).DB_PRIMARY

    /** Create real line snapshots, settle background work, then seed the status required for claim creation. */
    const createConfirmedOrderWithItem = async () => {
        const created = (
            await createTestOrder({
                projectId: project.id,
                accountId: customerAccount.id,
                truckId: truck.id,
                panelProductId: panelProduct.id,
            })
        )[0]
        await effects.drain()

        const { Order, OrderItem } = getDb()
        await Order.update(
            { status: ORDER.STATUS.ORDER_CONFIRMED },
            { where: { id: created.id } }
        )

        const items = await OrderItem.findAll({
            where: { OrderId: created.id },
            attributes: ['id'],
        })

        return {
            orderId: created.id,
            orderCode: created.orderCode,
            firstOrderItemId: items[0].id,
        }
    }

    const createClaim = async (orderId: number, orderItemId: string) =>
        createOrderReplacementClaimUseCase.execute({
            data: {
                OrderId: orderId,
                type: ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
                items: [
                    {
                        OrderItemId: orderItemId,
                        claimQty: 1,
                        displayOrder: 1,
                        reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.CRACK_BROKEN_PANEL,
                    },
                ],
            },
            CreatedByAccountId: customerAccount.id,
            customerId: customer.id,
            activeProjectId: project.id,
        })

    beforeAll(async () => {
        effects = trackBackgroundEffects()
        await cleanTablesAndReseed(
            'tb_bc_so_staging_entry_logs',
            'tb_bc_integration_outbox',
            'tb_order_replacement_claim_item_photo',
            'tb_order_replacement_claim_item',
            'tb_order_replacement_claim',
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
        })
        truck = await createTestTruck()
        panelProduct = await createTestPanelProduct()
        await assignProductsToProject(project.id, [panelProduct.id])
    })

    beforeEach(async () => {
        await cleanTables(
            'tb_bc_so_staging_entry_logs',
            'tb_bc_integration_outbox',
            'tb_order_replacement_claim_item_photo',
            'tb_order_replacement_claim_item',
            'tb_order_replacement_claim',
            'tb_notification',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order'
        )
    })

    afterEach(async () => { await effects?.drain() })
    afterAll(() => effects?.restore())

    /** Seed an eligible legacy SO after claim setup to exercise the cascade separately from confirmed rejection. */
    const cancelEligibleOrder = async (orderId: number) => {
        await DB_PRIMARY.Order.update({ status: ORDER.STATUS.ORDER_SENT }, { where: { id: orderId } })
        return cancelOrderUseCase.execute({
            orderId, roleId: ROLE_ID.ADMIN, userId: adminAccount.id, actorRole: 'Admin',
        })
    }

    it('leaves a submitted claim unchanged when confirmed cancellation is rejected', async () => {
        const { orderId, firstOrderItemId } = await createConfirmedOrderWithItem()
        const claim = await createClaim(orderId, firstOrderItemId)

        await expect(cancelOrderUseCase.execute({
            orderId, roleId: ROLE_ID.ADMIN, userId: adminAccount.id, actorRole: 'Admin',
        })).rejects.toMatchObject({ num: 400 })

        expect(await DB_PRIMARY.OrderReplacementClaim.findByPk(claim.id)).toMatchObject({
            status: ORDER_REPLACEMENT_CLAIM.STATUS.SUBMITTED,
        })
    })

    it('should move submitted replacement claims to CANCELLED when parent order is cancelled', async () => {
        const { orderId, firstOrderItemId } = await createConfirmedOrderWithItem()
        const claim = await createClaim(orderId, firstOrderItemId)

        await cancelEligibleOrder(orderId)

        const { OrderReplacementClaim } = getDb()
        const saved = await OrderReplacementClaim.findByPk(claim.id)
        expect(saved.status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.CANCELLED)
    })

    it('should move approved replacement claims to CANCELLED when parent order is cancelled', async () => {
        const { orderId, firstOrderItemId } = await createConfirmedOrderWithItem()
        const claim = await createClaim(orderId, firstOrderItemId)
        const { OrderReplacementClaimItem } = getDb()
        const items = await OrderReplacementClaimItem.findAll({
            where: { OrderReplacementClaimId: claim.id },
            attributes: ['id', 'claimQty'],
        })

        await approveOrderReplacementClaimUseCase.execute({
            replacementClaimId: claim.id,
            ReviewedByAccountId: adminAccount.id,
            data: {
                action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE,
                items: items.map((item: any) => ({
                    id: item.id,
                    approvedQty: Number(item.claimQty),
                })),
            },
        })

        await cancelEligibleOrder(orderId)

        const { OrderReplacementClaim } = getDb()
        const saved = await OrderReplacementClaim.findByPk(claim.id)
        expect(saved.status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.CANCELLED)
    })

    it('should move under-review replacement claims to CANCELLED when parent order is cancelled', async () => {
        const { orderId, firstOrderItemId } = await createConfirmedOrderWithItem()
        const claim = await createClaim(orderId, firstOrderItemId)

        await approveOrderReplacementClaimUseCase.execute({
            replacementClaimId: claim.id,
            ReviewedByAccountId: adminAccount.id,
            data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.UNDER_REVIEW },
        })

        await cancelEligibleOrder(orderId)

        const { OrderReplacementClaim } = getDb()
        const saved = await OrderReplacementClaim.findByPk(claim.id)
        expect(saved.status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.CANCELLED)
    })

    it('should keep rejected replacement claims rejected when parent order is cancelled', async () => {
        const { orderId, firstOrderItemId } = await createConfirmedOrderWithItem()
        const claim = await createClaim(orderId, firstOrderItemId)

        await approveOrderReplacementClaimUseCase.execute({
            replacementClaimId: claim.id,
            ReviewedByAccountId: adminAccount.id,
            data: {
                action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.REJECT,
                note: 'Invalid request',
            },
        })

        await cancelEligibleOrder(orderId)

        const { OrderReplacementClaim } = getDb()
        const saved = await OrderReplacementClaim.findByPk(claim.id)
        expect(saved.status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.REJECTED)
    })

    it('should reject review actions after a claim has been cancelled', async () => {
        const { orderId, firstOrderItemId } = await createConfirmedOrderWithItem()
        const claim = await createClaim(orderId, firstOrderItemId)

        await cancelEligibleOrder(orderId)

        await expect(
            approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim.id,
                ReviewedByAccountId: adminAccount.id,
                data: {
                    action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.REJECT,
                    note: 'Should fail',
                },
            })
        ).rejects.toThrow()
    })
})
