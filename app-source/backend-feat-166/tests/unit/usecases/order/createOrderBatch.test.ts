import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { trackBackgroundEffects } from '../../../mocks/TrackBackgroundEffects'

// Reload dependencies before applying this file's orchestration doubles.
vi.hoisted(() => vi.resetModules())
const mocks = vi.hoisted(() => ({
    config: { env: { ORDER_PO_ENV_CODE: 'PID' as string | null, LANG_ACTIVE: 'en' } },
    validateProject: vi.fn(), validateTruck: vi.fn(), validateDeliveryDates: vi.fn(),
    validateProductsWithAllowed: vi.fn(), validatePanelLengths: vi.fn(), resolveHeader: vi.fn(), buildSnapshots: vi.fn(),
    capacity: vi.fn(), generateCodes: vi.fn(), statusLogs: vi.fn(),
    projectRecipients: vi.fn(), adminRecipients: vi.fn(), sendEmail: vi.fn(), logError: vi.fn(),
}))
vi.mock('../../../../src/config/AllConfig', () => ({ default: mocks.config }))
vi.mock('../../../../src/usecases/order/helpers/OrderValidationHelper', () => ({
    validateProject: mocks.validateProject, validateTruck: mocks.validateTruck,
    validateDeliveryDates: mocks.validateDeliveryDates, validateProductsWithAllowed: mocks.validateProductsWithAllowed,
    validateOrderPanelLengths: mocks.validatePanelLengths,
}))
vi.mock('../../../../src/usecases/order/helpers/OrderProjectBsoSnapshotHelper', () => ({ resolveOrderProjectBsoHeader: mocks.resolveHeader }))
vi.mock('../../../../src/usecases/order/helpers/OrderSnapshotHelper', () => ({ buildOrderItemSnapshots: mocks.buildSnapshots }))
vi.mock('../../../../src/usecases/order/helpers/OrderWeightHelper', () => ({ validateTruckCapacity: mocks.capacity }))
vi.mock('../../../../src/usecases/order/GenerateOrderCodeUseCase', () => ({ generateOrderCodeUseCase: { executeBatch: mocks.generateCodes } }))
vi.mock('../../../../src/usecases/orderStatusLog', () => ({ bulkCreateOrderStatusLogUseCase: { executeBatch: mocks.statusLogs } }))
vi.mock('../../../../src/usecases/notification/helpers/NotificationRecipientHelper', () => ({
    normalizeUserIds: (ids: string[]) => [...new Set(ids.filter(Boolean))],
    resolveActiveProjectUserIdsByPermission: mocks.projectRecipients,
    resolveActiveUserIdsByPermission: mocks.adminRecipients,
}))
vi.mock('../../../../src/usecases/orderEmail', () => ({
    ORDER_EMAIL_EVENT: { ORDER_CREATED: 'ORDER_CREATED', ORDER_APPROVED_ADMIN: 'ORDER_APPROVED_ADMIN' },
    sendOrderEmailEventUseCase: { execute: mocks.sendEmail },
}))
vi.mock('../../../../src/telemetry/logger', () => ({ logError: mocks.logError }))

import { createOrderUseCase } from '../../../../src/usecases/order/CreateOrderUseCase'

const productId = '00000000-0000-4000-8000-000000000002'
const payload = {
    fulfillmentMethod: 'DELIVERY', TruckId: '00000000-0000-4000-8000-000000000001', truckCount: 5,
    deliveryStartDate: '2026-10-20', deliveryEndDate: '2026-10-21',
    shippingName: 'Contact', shippingCompany: 'Company', shippingAddress: 'Address', postalCode: '12345',
    customerPoBase: 'POXYZ', items: [{ ProductMasterId: productId, quantity: 100, displayOrder: 1 }],
}
const transaction = { marker: 'transaction' }
const db = {
    sequelize: { transaction: vi.fn(), query: vi.fn() },
    Order: { bulkCreate: vi.fn(), findAll: vi.fn() },
    OrderItem: { bulkCreate: vi.fn() }, Notification: { bulkCreate: vi.fn() },
}
const execute = (overrides = {}, internal = false) => createOrderUseCase.execute({
    projectId: 'project', CreatedByAccountId: 'creator', actorRole: internal ? 'Admin' : 'Customer Creator',
    autoApproveCustomerApproval: internal, data: { ...payload, ...overrides },
})

let effects: ReturnType<typeof trackBackgroundEffects>
beforeEach(() => {
    // Reset only owned doubles; unit files share module state in this repository.
    Object.values(mocks).forEach(value => { if (vi.isMockFunction(value)) value.mockReset() })
    Object.values(db).forEach(model => Object.values(model).forEach(mock => mock.mockReset()))
    effects = trackBackgroundEffects()
    vi.stubGlobal('DB_PRIMARY', db)
    mocks.config.env.ORDER_PO_ENV_CODE = 'PID'
    mocks.validateProject.mockResolvedValue({ id: 'project', code: 'PROJ', BcBlanketSalesOrderId: 'bso', bcBlanketOrderNo: 'BSO' })
    mocks.validateTruck.mockResolvedValue({ truckSize: 'LARGE', truckMaxLoadTon: 40, truckBelowToleranceTon: 0, truckAboveToleranceTon: 0 })
    mocks.validateProductsWithAllowed.mockResolvedValue(new Map([[productId, { category: 'ACCESSORY' }]]))
    mocks.resolveHeader.mockReturnValue({ BcBlanketSalesOrderId: 'bso', bcBlanketOrderNo: 'BSO' })
    mocks.buildSnapshots.mockReturnValue({ snapshots: [{ quantity: 100, displayOrder: 1 }], totalWeightKg: 1000 })
    mocks.generateCodes.mockImplementation(async ({ count }) => Array.from({ length: count }, (_, index) => `ORD${index + 1}`))
    db.Order.bulkCreate.mockResolvedValue([])
    // Deliberately reverse the read order and leave ID gaps: bulk ID assumptions must not matter.
    db.Order.findAll.mockImplementation(async () => {
        const rows = db.Order.bulkCreate.mock.calls[0][0]
        return rows.map((row: { orderCode: string }, index: number) => ({ id: 123 + index * 7, orderCode: row.orderCode })).reverse()
    })
    db.sequelize.transaction.mockImplementation(async (callback) => callback(transaction))
    db.sequelize.query.mockResolvedValue([undefined, 1])
    db.OrderItem.bulkCreate.mockResolvedValue([])
    mocks.statusLogs.mockResolvedValue(undefined)
    mocks.projectRecipients.mockResolvedValue(['approver1', 'approver1', 'approver2'])
    mocks.adminRecipients.mockResolvedValue(['admin1', 'admin2'])
    db.Notification.bulkCreate.mockResolvedValue([])
    mocks.sendEmail.mockResolvedValue(undefined)
})

afterEach(async () => {
    try { await effects.drain() } finally {
        effects.restore()
        vi.unstubAllGlobals()
    }
})

describe('CreateOrder batch orchestration', () => {
    it('does not persist client-supplied final PO or suffix', async () => {
        await execute({ customerPoNumber: 'FORGED', customerPoSuffix: 'PSGZZZZZZ' })
        expect(db.Order.bulkCreate.mock.calls[0][0][0]).toMatchObject({
            customerPoBase: 'POXYZ', customerPoSuffix: null, customerPoNumber: null,
        })
        expect(db.sequelize.query.mock.calls[0][1].replacements).toMatchObject({
            suffix0: 'PID00003F', po0: 'POXYZ-PID00003F',
        })
        await vi.waitFor(() => expect(mocks.sendEmail).toHaveBeenCalledTimes(1))
    })

    it('combines five trucks into one order and preserves zero tolerances', async () => {
        const result = await execute()
        expect(result).toEqual({ orders: [{ id: 123, orderCode: 'ORD1' }] })
        expect(mocks.capacity).toHaveBeenCalledWith(1000, 40, 0, 5)
        expect(mocks.resolveHeader).toHaveBeenCalledWith('project', expect.objectContaining({
            id: 'project', BcBlanketSalesOrderId: 'bso', bcBlanketOrderNo: 'BSO',
        }))
        expect(mocks.validatePanelLengths).toHaveBeenCalledWith(expect.any(Map), payload.items)
        expect(mocks.statusLogs).toHaveBeenCalledTimes(1)
        expect(mocks.statusLogs.mock.calls[0][0].transitions).toHaveLength(1)
        expect(db.Order.bulkCreate.mock.calls[0][0]).toEqual([expect.objectContaining({
            truckCount: 5, customerPoBase: 'POXYZ', truckAboveToleranceTon: 0, truckBelowToleranceTon: 0,
        })])
        expect(db.sequelize.query.mock.calls[0][1]).toMatchObject({
            transaction, replacements: { orderIds: [123], suffix0: 'PID00003F', po0: 'POXYZ-PID00003F' },
        })
        await vi.waitFor(() => expect(mocks.sendEmail).toHaveBeenCalledTimes(1))
    })

    it('copies quantities in full, maps real IDs by code, and resolves recipients once', async () => {
        const result = await execute({ orderCreationMode: 'SPLIT' })
        expect(result.orders.map((order) => order.id)).toEqual([123, 130, 137, 144, 151])
        expect(result.orders.every((order) => Object.keys(order).sort().join(',') === 'id,orderCode')).toBe(true)
        expect(mocks.capacity).toHaveBeenCalledWith(1000, 40, 0, 1)
        const headers = db.Order.bulkCreate.mock.calls[0][0]
        expect(headers).toHaveLength(5)
        expect(headers.every((row: { truckCount: number }) => row.truckCount === 1)).toBe(true)
        const items = db.OrderItem.bulkCreate.mock.calls[0][0]
        expect(items).toHaveLength(5)
        expect(items.every((row: { quantity: number }) => row.quantity === 100)).toBe(true)
        expect(new Set(items.map((row: { id: string }) => row.id)).size).toBe(5)
        expect(db.Order.findAll).toHaveBeenCalledTimes(1)
        expect(db.sequelize.query).toHaveBeenCalledTimes(1)
        await vi.waitFor(() => expect(db.Notification.bulkCreate).toHaveBeenCalledTimes(1))
        expect(db.Notification.bulkCreate.mock.calls[0][0]).toHaveLength(10)
        expect(mocks.projectRecipients).toHaveBeenCalledTimes(1)
        await vi.waitFor(() => expect(mocks.sendEmail).toHaveBeenCalledTimes(5))
    })

    it('bulk logs both internal status transitions and targets admins', async () => {
        await execute({ orderCreationMode: 'SPLIT' }, true)
        expect(mocks.statusLogs).toHaveBeenCalledTimes(1)
        expect(mocks.statusLogs.mock.calls[0][0].transaction).toBe(transaction)
        const transitions = mocks.statusLogs.mock.calls[0][0].transitions
        expect(transitions).toHaveLength(2)
        expect(transitions[0]).toMatchObject({ fromStatus: null, toStatus: 'order_created' })
        expect(transitions[1]).toMatchObject({ fromStatus: 'order_created', toStatus: 'order_sent' })
        expect(transitions.every((transition: { orders: unknown[] }) => transition.orders.length === 5)).toBe(true)
        await vi.waitFor(() => expect(db.Notification.bulkCreate).toHaveBeenCalledTimes(1))
        expect(mocks.adminRecipients).toHaveBeenCalledTimes(1)
        expect(mocks.projectRecipients).not.toHaveBeenCalled()
        expect(db.Notification.bulkCreate.mock.calls[0][0].every((row: { type: string }) => row.type === 'ORDER_SENT')).toBe(true)
        await vi.waitFor(() => expect(mocks.sendEmail).toHaveBeenCalledTimes(5))
    })

    it('allocates a suffix even without a PO base and creates one self-collection order', async () => {
        const result = await execute({ fulfillmentMethod: 'SELF_COLLECTION', TruckId: null, truckCount: null, customerPoBase: null })
        expect(result.orders).toHaveLength(1)
        expect(mocks.capacity).not.toHaveBeenCalled()
        expect(db.sequelize.query.mock.calls[0][1].replacements).toMatchObject({ suffix0: 'PID00003F', po0: null })
        await vi.waitFor(() => expect(mocks.sendEmail).toHaveBeenCalledTimes(1))
    })

    it('refuses missing environment identity before any DB transaction', async () => {
        mocks.config.env.ORDER_PO_ENV_CODE = null
        await expect(execute()).rejects.toMatchObject({ num: 500 })
        expect(db.sequelize.transaction).not.toHaveBeenCalled()
    })

    it.each(['items', 'logs', 'po', 'overflow'])('propagates %s failure inside the transaction without side effects', async (stage) => {
        if (stage === 'items') db.OrderItem.bulkCreate.mockRejectedValue(new Error('items failed'))
        if (stage === 'logs') mocks.statusLogs.mockRejectedValue(new Error('logs failed'))
        if (stage === 'po') db.sequelize.query.mockRejectedValue(new Error('po failed'))
        if (stage === 'overflow') db.Order.findAll.mockResolvedValue([{ id: 2176782336, orderCode: 'ORD1' }])
        await expect(execute()).rejects.toBeDefined()
        expect(db.Notification.bulkCreate).not.toHaveBeenCalled()
        expect(mocks.projectRecipients).not.toHaveBeenCalled()
        expect(mocks.sendEmail).not.toHaveBeenCalled()
    })

    it('returns success even when notification insertion fails after commit', async () => {
        db.Notification.bulkCreate.mockRejectedValue(new Error('notification unavailable'))
        await expect(execute()).resolves.toEqual({ orders: [{ id: 123, orderCode: 'ORD1' }] })
        await vi.waitFor(() => expect(mocks.logError).toHaveBeenCalled())
        await vi.waitFor(() => expect(mocks.sendEmail).toHaveBeenCalledTimes(1))
    })

    it('logs recipient lookup failure without rejecting the committed create', async () => {
        mocks.projectRecipients.mockRejectedValue(new Error('recipient lookup failed'))
        await expect(execute()).resolves.toMatchObject({ orders: [{ id: 123 }] })
        await vi.waitFor(() => expect(mocks.logError).toHaveBeenCalled())
        expect(db.Notification.bulkCreate).not.toHaveBeenCalled()
        await vi.waitFor(() => expect(mocks.sendEmail).toHaveBeenCalledTimes(1))
    })

    it('logs individual email failures and still attempts every order email', async () => {
        mocks.sendEmail.mockRejectedValue(new Error('email unavailable'))
        const result = await execute({ orderCreationMode: 'SPLIT' })
        expect(result.orders).toHaveLength(5)
        await vi.waitFor(() => expect(mocks.sendEmail).toHaveBeenCalledTimes(5))
        await vi.waitFor(() => expect(mocks.logError).toHaveBeenCalledTimes(5))
    })

    it('bounds email concurrency to two while continuing after individual jobs finish', async () => {
        let active = 0
        let maximum = 0
        const releases: Array<() => void> = []
        mocks.sendEmail.mockImplementation(() => {
            active++
            maximum = Math.max(maximum, active)
            return new Promise<void>((resolve) => {
                releases.push(() => { active--; resolve() })
            })
        })
        try {
            await execute({ orderCreationMode: 'SPLIT', truckCount: 3 })
            await vi.waitFor(() => expect(mocks.sendEmail).toHaveBeenCalledTimes(2))
            releases.shift()!()
            await vi.waitFor(() => expect(mocks.sendEmail).toHaveBeenCalledTimes(3))
            expect(maximum).toBe(2)
        } finally {
            // Release a third job even if an assertion failed before it started.
            mocks.sendEmail.mockImplementation(async () => undefined)
            releases.splice(0).forEach((release) => release())
        }
    })
})
