import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'

const mocks = vi.hoisted(() => ({ permissions: vi.fn() }))
vi.mock('../../../../src/helpers/PermissionCheckHelper', () => ({
    permissionCheckHelper: { getRolePermissionCodes: mocks.permissions },
}))
import { getOrderUseCase } from '../../../../src/usecases/order/GetOrderUseCase'

const db = {
    Order: { findOne: vi.fn() }, OrderItem: { findAll: vi.fn() },
    BcIntegrationOutbox: { findOne: vi.fn() },
    Account: {}, Project: {}, Customer: {}, ProductMaster: {}, Upload: {},
}
const data = {
    id: 123, status: 'order_created', CreatedByAccountId: 'creator',
    customerPoBase: 'PO', customerPoSuffix: 'PID00003F', customerPoNumber: 'PO-PID00003F',
    Project: { bsoStatus: 'IN_PROGRESS' },
}
/** Vary trusted audience while keeping the mocked SO and permissions stable for field-control assertions. */
const read = (internal = false) => getOrderUseCase.execute({
    orderId: 123, roleId: 'role', userId: 'creator',
    customerId: internal ? null : 'customer', activeProjectId: internal ? undefined : 'project',
})
beforeEach(() => {
    mocks.permissions.mockReset()
    db.Order.findOne.mockReset()
    db.OrderItem.findAll.mockReset()
    db.BcIntegrationOutbox.findOne.mockReset()
    vi.stubGlobal('DB_PRIMARY', db)
    mocks.permissions.mockResolvedValue([PERMISSION_CODE.ORDER.ORDER.UPDATE_OWN, PERMISSION_CODE.ORDER.ORDER.UPDATE_ANY])
    db.Order.findOne.mockResolvedValue({ id: 123, toJSON: () => ({ ...data }) })
    db.OrderItem.findAll.mockResolvedValue([])
    db.BcIntegrationOutbox.findOne.mockResolvedValue(null)
})
afterEach(() => vi.unstubAllGlobals())

describe('GetOrder PO and BC permissions', () => {
    it.each([false, true])('returns base/suffix and edit permission for internal=%s without extra lookups', async (internal) => {
        const result = await read(internal)
        expect(result).toMatchObject({
            customerPoBase: 'PO', customerPoSuffix: 'PID00003F', customerPoNumber: 'PO-PID00003F',
            permissions: { canEdit: true, canEditBcRelevantFields: true },
        })
        expect(db.BcIntegrationOutbox.findOne).toHaveBeenCalledTimes(1)
    })

    it.each(['FAILED', 'SUCCESS', 'CANCELLED'])('locks BC fields for historical %s without locking other editable headers', async (status) => {
        db.BcIntegrationOutbox.findOne.mockResolvedValue({ status, toJSON: () => ({ status }) })
        const result = await read()
        expect(result.permissions).toMatchObject({ canEdit: true, canEditBcRelevantFields: false, canEditTruckFields: true })
        expect(result.BcSoStaging).toBeNull()
    })

    it.each(['PENDING', 'PROCESSING', 'RETRY_SCHEDULED'])('blocks external editing while BC status is %s', async (status) => {
        db.BcIntegrationOutbox.findOne.mockResolvedValue({ status, toJSON: () => ({ status }) })
        expect((await read()).permissions).toMatchObject({ canEdit: false, canEditBcRelevantFields: false })
    })

    it('keeps the internal edit entry on confirmed orders and locks both field groups', async () => {
        const confirmed = { ...data, status: 'order_confirmed' }
        db.Order.findOne.mockResolvedValue({ ...confirmed, toJSON: () => confirmed })
        expect((await read(true)).permissions).toMatchObject({
            canEdit: true, canEditBcRelevantFields: false, canEditTruckFields: false,
        })
    })

    it('does not expose field permission without general edit permission', async () => {
        mocks.permissions.mockResolvedValue([])
        expect((await read()).permissions).toMatchObject({ canEdit: false, canEditBcRelevantFields: false })
    })

    it('returns explicit null legacy fields and retains the final PO', async () => {
        db.Order.findOne.mockResolvedValue({ id: 123, toJSON: () => ({
            ...data, customerPoBase: undefined, customerPoSuffix: undefined, customerPoNumber: 'LEGACY',
        }) })
        expect(await read()).toMatchObject({ customerPoBase: null, customerPoSuffix: null, customerPoNumber: 'LEGACY' })
    })
})
