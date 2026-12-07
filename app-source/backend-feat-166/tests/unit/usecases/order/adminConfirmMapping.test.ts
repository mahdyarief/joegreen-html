import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ORDER } from '../../../../src/constants/AppConstants'

// Isolate approval orchestration from BC, item materialization, and enqueue side effects.
const mocks = vi.hoisted(() => ({
    access: vi.fn(), plan: vi.fn(), status: vi.fn(), localStatus: vi.fn(),
    ensureItems: vi.fn(), outbox: vi.fn(), transition: vi.fn(), notify: vi.fn(), processing: vi.fn(),
}))
vi.mock('../../../../src/helpers/PermissionCheckHelper', () => ({ permissionCheckHelper: { hasAll: mocks.access } }))
vi.mock('../../../../src/usecases/order/helpers/OrderBsoConfirmAllocationPlanner', () => ({ planOrderBsoConfirmAllocation: mocks.plan }))
vi.mock('../../../../src/usecases/order/helpers/OrderBsoStatusCheckHelper', () => ({
    assertBcBsoStatusOrderable: mocks.status, OrderBsoStatusCheckError: class extends Error {},
}))
vi.mock('../../../../src/usecases/order/helpers/OrderBsoAvailabilityHelper', () => ({ OrderBsoAvailabilityCheckError: class extends Error {} }))
vi.mock('../../../../src/usecases/order/helpers/OrderValidationHelper', () => ({ assertProjectBsoOrderable: mocks.localStatus }))
vi.mock('../../../../src/usecases/order/flow/EnsureOrderItemsHaveItemUseCase', () => ({ ensureOrderItemsHaveItemUseCase: { execute: mocks.ensureItems } }))
vi.mock('../../../../src/usecases/order/helpers/OrderBcSoStagingOutboxHelper', () => ({ ensureOrderBcSoStagingOutbox: mocks.outbox }))
vi.mock('../../../../src/usecases/order/flow/TransitionOrderStatusUseCase', () => ({ transitionOrderStatusUseCase: { execute: mocks.transition } }))
vi.mock('../../../../src/usecases/notification', () => ({ notifyOrderEventUseCase: { execute: mocks.notify } }))
vi.mock('../../../../src/usecases/order/helpers/OrderBcSoStagingProcessingGuardHelper', () => ({ assertNoProcessingBcSoStaging: mocks.processing }))
vi.mock('../../../../src/usecases/orderEmail', () => ({ ORDER_EMAIL_EVENT: {}, sendOrderEmailEventUseCase: { execute: vi.fn() } }))

import { adminApprovalUseCase } from '../../../../src/usecases/order/flow/AdminApprovalUseCase'
import { OrderBsoAvailabilityCheckError } from '../../../../src/usecases/order/helpers/OrderBsoAvailabilityHelper'
import { OrderBsoStatusCheckError } from '../../../../src/usecases/order/helpers/OrderBsoStatusCheckHelper'

const order = {
    id: 123, orderCode: 'ORDER-123', status: ORDER.STATUS.ORDER_SENT,
    ProjectId: 'project', bcBlanketOrderNo: 'BSO-TEST', CreatedByAccountId: 'creator',
    Project: { id: 'project', bsoStatus: 'IN_PROGRESS' },
}
// A transaction is available for success only; failure tests assert it is never opened.
const transaction = { LOCK: { UPDATE: 'UPDATE' } }
const db = { Order: { findByPk: vi.fn() }, Project: {}, sequelize: { transaction: vi.fn() } }

/** Exercise the public admin action rather than its private orchestration method. */
const confirm = () => adminApprovalUseCase.execute({
    orderId: 123, roleId: 'admin-role', userId: 'admin', actorRole: 'Admin', data: { action: 'approve' },
})

beforeEach(() => {
    Object.values(mocks).forEach(mock => mock.mockReset())
    db.Order.findByPk.mockReset()
    db.sequelize.transaction.mockReset()
    vi.stubGlobal('DB_PRIMARY', db)
    mocks.access.mockResolvedValue(true)
    db.Order.findByPk.mockResolvedValue(order)
    db.sequelize.transaction.mockImplementation(callback => callback(transaction))
    mocks.outbox.mockResolvedValue({ skipped: false, enqueued: true })
})

afterEach(() => vi.unstubAllGlobals())

describe('admin confirm mapping failure boundary', () => {
    it('returns the frozen mapping error without materializing items or creating/enqueuing an outbox', async () => {
        const details = {
            summary: { totalItems: 2, unmappedItems: 1, displayedUnmappedItems: 1, truncated: false },
            unmappedItems: [{
                orderItemId: 'item', productMasterId: 'product', productName: 'Panel', productCode: 'PANEL',
                displaySpecification: null, itemCode: null, lengthMm: 3050,
            }],
        }
        mocks.plan.mockResolvedValue({ ok: false, order, details })

        await expect(confirm()).rejects.toMatchObject({ num: 400, code: ORDER.BSO_CONFIRM.LINE_MAPPING_REQUIRED_CODE, details })
        expect(mocks.status).toHaveBeenCalledOnce()
        expect(db.sequelize.transaction).not.toHaveBeenCalled()
        expect(mocks.ensureItems).not.toHaveBeenCalled()
        expect(mocks.outbox).not.toHaveBeenCalled()
        expect(mocks.transition).not.toHaveBeenCalled()
    })

    it('preserves the existing quantity error when mapping is complete', async () => {
        const details = { summary: { totalItems: 1, insufficientItems: 1 }, insufficientItems: [{ shortagePcs: 2 }] }
        mocks.plan.mockResolvedValue({ ok: false, order, details })
        await expect(confirm()).rejects.toMatchObject({ num: 400, code: 'ORDER_BSO_QUANTITY_INSUFFICIENT', details })
        expect(db.sequelize.transaction).not.toHaveBeenCalled()
        expect(mocks.outbox).not.toHaveBeenCalled()
    })

    it.each(['status', 'availability'])('retains retryable 503 on %s check failure', async (kind) => {
        if (kind === 'status') mocks.status.mockRejectedValue(new OrderBsoStatusCheckError('Unavailable'))
        else mocks.plan.mockRejectedValue(new OrderBsoAvailabilityCheckError('Unavailable'))
        await expect(confirm()).rejects.toMatchObject({
            num: 503, code: kind === 'status' ? 'ORDER_BSO_STATUS_CHECK_FAILED' : 'ORDER_BSO_AVAILABILITY_CHECK_FAILED',
            details: { retryable: true },
        })
        expect(db.sequelize.transaction).not.toHaveBeenCalled()
        expect(mocks.ensureItems).not.toHaveBeenCalled()
        expect(mocks.outbox).not.toHaveBeenCalled()
    })

    it('forwards successful allocated entries unchanged and keeps the order sent', async () => {
        const entries = [{ representativeOrderItemId: 'item', blanketOrderNo: 'BSO-TEST', blanketOrderLineNo: 10000, quantity: 18 }]
        mocks.plan.mockResolvedValue({ ok: true, order, entries })
        await expect(confirm()).resolves.toMatchObject({ status: ORDER.STATUS.ORDER_SENT, isBcProcessing: true, bcSoStagingStatus: 'PENDING' })
        expect(mocks.outbox).toHaveBeenCalledWith(expect.objectContaining({ allocatedEntries: entries, transaction }))
        expect(mocks.outbox.mock.calls[0][0].allocatedEntries).toBe(entries)
        expect(mocks.ensureItems).toHaveBeenCalledOnce()
    })

    it('checks permission before calling BC or the planner', async () => {
        mocks.access.mockResolvedValue(false)
        await expect(confirm()).rejects.toMatchObject({ num: 403 })
        expect(mocks.status).not.toHaveBeenCalled()
        expect(mocks.plan).not.toHaveBeenCalled()
        expect(db.sequelize.transaction).not.toHaveBeenCalled()
    })
})
