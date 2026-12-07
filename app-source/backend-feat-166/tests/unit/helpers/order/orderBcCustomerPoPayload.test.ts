import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../src/config/BullMQConfig', () => ({ QUEUE_NAMES: { BC_PUSH_OUTBOX: 'BC_PUSH_OUTBOX' } }))
vi.mock('../../../../src/queues/QueueManager', () => ({ default: {} }))
vi.mock('../../../../src/usecases/bcIntegration/run', () => ({ bcIntegrationRunWriterUseCase: {} }))
vi.mock('../../../../src/telemetry/logger', () => ({ logError: vi.fn() }))

import { buildSoStagingPayload, ensureOrderBcSoStagingOutbox } from '../../../../src/usecases/order/helpers/OrderBcSoStagingOutboxHelper'
import type { OrderBsoConfirmAllocatedEntry } from '../../../../src/usecases/order/helpers/OrderBsoConfirmAllocationPlanner'

const header = { id: 123, orderCode: 'ORD123', customerPoNumber: 'POXYZ-DID00003F', bcBlanketOrderNo: 'BSO' }
const allocation = (index: number) => ({
    representativeOrderItemId: `item-${index}`, blanketOrderNo: 'BSO', blanketOrderLineNo: index,
    quantity: 1.8, quantity2nd: 1, uomCode: 'M2', uom2ndCode: 'PC',
}) as OrderBsoConfirmAllocatedEntry
const build = (order = header) => buildSoStagingPayload({
    order, entryNos: [900000010, 900000011], allocatedEntries: [allocation(1), allocation(2)],
    confirmContext: { actionByAccountId: 'admin', actorRole: 'Admin' },
})
const query = vi.fn()
const findOne = vi.fn()
beforeEach(() => {
    query.mockReset().mockResolvedValue([header])
    findOne.mockReset()
    vi.stubGlobal('DB_PRIMARY', { sequelize: { query }, BcIntegrationOutbox: { findOne } })
})
afterEach(() => vi.unstubAllGlobals())

describe('BE staging stored PO contract', () => {
    it('keeps PO as local metadata and omits it from every BC staging entry', () => {
        const result = build()
        expect(result).toMatchObject({ customerPoNumber: header.customerPoNumber })
        expect(result).not.toHaveProperty('customerPoBase')
        expect(result).not.toHaveProperty('payloadVersion')
        result.entries.forEach(entry => expect(entry).not.toHaveProperty('customerPoNo'))
        expect(result.entries.map(entry => entry.entryNo)).toEqual([900000010, 900000011])
        expect(query).not.toHaveBeenCalled()
    })

    it('omits PO fields when the order has no final PO', () => {
        const result = buildSoStagingPayload({
            order: { ...header, customerPoNumber: null },
            entryNos: [900000010], allocatedEntries: [allocation(1)],
        })
        expect(result).not.toHaveProperty('customerPoNumber')
        expect(result.entries[0]).not.toHaveProperty('customerPoNo')
    })

    it('preserves a legacy reference only as root metadata', () => {
        const result = build({ ...header, customerPoNumber: 'LEGACY' })
        expect(result.customerPoNumber).toBe('LEGACY')
        expect(result.entries[0]).not.toHaveProperty('customerPoNo')
    })

    it('does not apply BC PO validation to local metadata or transmit it', () => {
        const result = build({ ...header, customerPoNumber: 'A'.repeat(36) })
        expect(result.customerPoNumber).toBe('A'.repeat(36))
        expect(result.entries[0]).not.toHaveProperty('customerPoNo')
    })

    it('keeps the existing processing guard without reading payload-version metadata', async () => {
        findOne.mockResolvedValue({ id: 1, status: 'PENDING' })
        await expect(ensureOrderBcSoStagingOutbox({
            orderId: 123, transaction: { LOCK: { UPDATE: 'UPDATE' } } as any, allocatedEntries: [],
        })).rejects.toMatchObject({ num: 400 })
        expect(query).toHaveBeenCalledTimes(1)
        expect(findOne).toHaveBeenCalledWith(expect.objectContaining({ attributes: ['id', 'status'] }))
    })

    it('keeps already-successful legacy outboxes unchanged', async () => {
        findOne.mockResolvedValue({ id: 1, status: 'SUCCESS', requestPayload: {} })
        expect(await ensureOrderBcSoStagingOutbox({
            orderId: 123, transaction: { LOCK: { UPDATE: 'UPDATE' } } as any, allocatedEntries: [],
        })).toMatchObject({ outboxId: '1', enqueued: false })
        expect(query).toHaveBeenCalledTimes(1)
    })
})
