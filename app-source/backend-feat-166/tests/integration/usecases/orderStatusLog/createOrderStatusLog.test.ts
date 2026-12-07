/**
 * CreateOrderStatusLog Integration Tests
 * Tests for creating order status log entries with auto-note generation
 */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { createOrderStatusLogUseCase } from '../../../../src/usecases/orderStatusLog'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestProject,
    createTestPanelProduct,
    createTestTruck,
    createTestOrder,
    createTestSystemSetting,
    assignProductsToProject,
    ROLE_ID,
} from '../../../fixtures'
import { ORDER, ORDER_LOG_EVENT_TYPE } from '../../../../src/constants/AppConstants'
import {
    getOrderActionNote,
    getOrderTransitionNote,
    ORDER_ACTION_LOG,
    ORDER_TRANSITION_NOTE,
} from '../../../../src/usecases/orderStatusLog/helpers/OrderStatusLogHelper'

describe('CreateOrderStatusLog', () => {
    // Shared test data
    let customer: { id: string }
    let project: { id: string }
    let customerAccount: { id: string }
    let adminAccount: { id: string }
    let truck: { id: string }
    let panelProduct: { id: string }
    let order: { id: number }

    beforeAll(async () => {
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

        // Create base test data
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

    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_order_status_log',
            'tb_order_item',
            'tb_order'
        )

        // Create order (this also creates initial status log)
        order = (await createTestOrder({
            projectId: project.id,
            accountId: customerAccount.id,
            truckId: truck.id,
            panelProductId: panelProduct.id,
        }))[0]
    })

    // ============================================
    // REJECTION VALIDATION
    // ============================================
    describe('Rejection Validation', () => {
        it('should require note for rejection by customer', async () => {
            await expect(
                createOrderStatusLogUseCase.execute({
                    OrderId: order.id,
                    fromStatus: ORDER.STATUS.ORDER_CREATED,
                    toStatus: ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER,
                    ActionByAccountId: customerAccount.id,
                    actorRole: 'CustomerApprover',
                    // note is missing
                })
            ).rejects.toThrow()
        })

        it('should require note for rejection by admin', async () => {
            await expect(
                createOrderStatusLogUseCase.execute({
                    OrderId: order.id,
                    fromStatus: ORDER.STATUS.ORDER_SENT,
                    toStatus: ORDER.STATUS.ORDER_REJECTED_BY_ADMIN,
                    ActionByAccountId: customerAccount.id,
                    actorRole: 'Admin',
                    // note is missing
                })
            ).rejects.toThrow()
        })

        it('should allow rejection with note provided', async () => {
            await createOrderStatusLogUseCase.execute({
                OrderId: order.id,
                fromStatus: ORDER.STATUS.ORDER_CREATED,
                toStatus: ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER,
                ActionByAccountId: customerAccount.id,
                actorRole: 'CustomerApprover',
                note: 'Missing delivery details',
            })

            const { OrderStatusLog } = (global as any).DB_PRIMARY
            const logs = await OrderStatusLog.findAll({
                where: { OrderId: order.id },
                order: [['id', 'DESC']],
            })

            expect(logs[0].toStatus).toBe(ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER)
            expect(logs[0].note).toBe('Missing delivery details')
        })
    })

    // ============================================
    // LOG CREATION
    // ============================================
    describe('Log Creation', () => {
        it('should create log with all required fields', async () => {
            await createOrderStatusLogUseCase.execute({
                OrderId: order.id,
                fromStatus: ORDER.STATUS.ORDER_SENT,
                toStatus: ORDER.STATUS.ORDER_CONFIRMED,
                ActionByAccountId: customerAccount.id,
                actorRole: 'Admin',
            })

            const { OrderStatusLog } = (global as any).DB_PRIMARY
            const logs = await OrderStatusLog.findAll({
                where: { OrderId: order.id },
                order: [['id', 'DESC']],
            })

            const log = logs[0]
            expect(log.OrderId).toBe(order.id)
            expect(log.fromStatus).toBe(ORDER.STATUS.ORDER_SENT)
            expect(log.toStatus).toBe(ORDER.STATUS.ORDER_CONFIRMED)
            expect(log.ActionByAccountId).toBe(customerAccount.id)
            expect(log.actorRole).toBe('Admin')
            expect(log.note).toBe('Confirmed by Admin')
            expect(log.eventType).toBe(ORDER_LOG_EVENT_TYPE.ORDER_STATUS_CHANGED)
            expect(log.OrderReplacementClaimId).toBeNull()
            expect(log.createdAt).toBeDefined()
        })

        it('should store custom note when provided', async () => {
            const customNote = 'Custom approval message'

            await createOrderStatusLogUseCase.execute({
                OrderId: order.id,
                fromStatus: ORDER.STATUS.ORDER_SENT,
                toStatus: ORDER.STATUS.ORDER_CONFIRMED,
                ActionByAccountId: customerAccount.id,
                actorRole: 'Admin',
                note: customNote,
            })

            const { OrderStatusLog } = (global as any).DB_PRIMARY
            const logs = await OrderStatusLog.findAll({
                where: { OrderId: order.id },
                order: [['id', 'DESC']],
            })

            expect(logs[0].note).toBe(customNote)
        })

        it('should allow action-only log when caller provides explicit note', async () => {
            await createOrderStatusLogUseCase.execute({
                OrderId: order.id,
                fromStatus: ORDER.STATUS.ORDER_CONFIRMED,
                toStatus: ORDER.STATUS.ORDER_CONFIRMED,
                ActionByAccountId: adminAccount.id,
                actorRole: 'Admin',
                note: getOrderActionNote(ORDER_ACTION_LOG.ADMIN_ALLOWED_CUSTOMER_EDIT),
            })

            const { OrderStatusLog } = (global as any).DB_PRIMARY
            const logs = await OrderStatusLog.findAll({
                where: { OrderId: order.id },
                order: [['id', 'DESC']],
            })

            expect(logs[0].fromStatus).toBe(ORDER.STATUS.ORDER_CONFIRMED)
            expect(logs[0].toStatus).toBe(ORDER.STATUS.ORDER_CONFIRMED)
            expect(logs[0].ActionByAccountId).toBe(adminAccount.id)
            expect(logs[0].eventType).toBe(ORDER_LOG_EVENT_TYPE.ORDER_ACTION)
            expect(logs[0].note).toBe(
                getOrderActionNote(ORDER_ACTION_LOG.ADMIN_ALLOWED_CUSTOMER_EDIT)
            )
        })

        it('should store custom transition note for confirmed edit resubmission', async () => {
            await createOrderStatusLogUseCase.execute({
                OrderId: order.id,
                fromStatus: ORDER.STATUS.ORDER_CONFIRMED,
                toStatus: ORDER.STATUS.ORDER_CREATED,
                ActionByAccountId: customerAccount.id,
                actorRole: 'Customer Creator',
                note: getOrderTransitionNote(ORDER_TRANSITION_NOTE.CONFIRMED_EDIT_RESUBMITTED),
            })

            const { OrderStatusLog } = (global as any).DB_PRIMARY
            const logs = await OrderStatusLog.findAll({
                where: { OrderId: order.id },
                order: [['id', 'DESC']],
            })

            expect(logs[0].fromStatus).toBe(ORDER.STATUS.ORDER_CONFIRMED)
            expect(logs[0].toStatus).toBe(ORDER.STATUS.ORDER_CREATED)
            expect(logs[0].note).toBe(
                getOrderTransitionNote(ORDER_TRANSITION_NOTE.CONFIRMED_EDIT_RESUBMITTED)
            )
        })
    })
})
