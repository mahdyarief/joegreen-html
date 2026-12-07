import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ORDER, PRODUCT_MASTER } from '../../../../src/constants/AppConstants'
import { planOrderBsoConfirmAllocation } from '../../../../src/usecases/order/helpers/OrderBsoConfirmAllocationPlanner'
import {
    buildBsoLineAvailabilityKey,
    fetchBsoLineAvailabilities,
} from '../../../../src/usecases/order/helpers/OrderBsoAvailabilityHelper'

// Keep real key normalization while replacing the only upstream availability call.
vi.mock('../../../../src/usecases/order/helpers/OrderBsoAvailabilityHelper', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../../../src/usecases/order/helpers/OrderBsoAvailabilityHelper')>()
    return { ...actual, fetchBsoLineAvailabilities: vi.fn() }
})

const query = vi.fn()
const availability = vi.mocked(fetchBsoLineAvailabilities)

/** Joined query fixture with one panel identity and a valid PC-to-M2 conversion. */
function orderItem(overrides = {}) {
    return {
        id: 123, orderCode: 'ORDER-123', ProjectId: 'project', bcBlanketOrderNo: 'BSO-TEST',
        orderItemId: 'item-1', ProductMasterId: 'product', snapProductCode: 'PANEL',
        snapProductName: 'Example panel', snapDisplaySpecification: '600 x 3000 mm',
        itemCode: 'PANEL-3000', category: PRODUCT_MASTER.CATEGORY.PANEL,
        quantity: 30, snapWidthMm: 600, lengthMm: 3000, displayOrder: 1, snapUnitOfMeasure: null,
        ...overrides,
    }
}

/** Active candidate fixture returned by the Project/BSO-scoped query. */
function candidate(overrides = {}) {
    return {
        BcBlanketSalesOrderLineId: 'line-1', ProductMasterId: 'product',
        bcBlanketOrderNo: 'BSO-TEST', bcBlanketOrderLineNo: 10000,
        bcBlanketOrderLineItemNo: 'BC-ITEM', lengthMm: 3000, uom: 'M2', uom2nd: 'PC',
        ...overrides,
    }
}

/** Supply only the two existing read queries; any unexpected write needs another double. */
function seed(items: ReturnType<typeof orderItem>[], candidates: ReturnType<typeof candidate>[]) {
    query.mockResolvedValueOnce(items).mockResolvedValueOnce(candidates)
}

/** Build the mocked BC response keyed exactly like the real availability helper. */
function availableLines(lines: Array<[number, number]>) {
    return new Map(lines.map(([blanketOrderLineNo, availableQuantity]) => [
        buildBsoLineAvailabilityKey({ blanketOrderNo: 'BSO-TEST', blanketOrderLineNo }),
        { blanketOrderNo: 'BSO-TEST', blanketOrderLineNo, availableQuantity },
    ]))
}

beforeEach(() => {
    // Only read-query doubles are supplied: the planner must not require write models.
    query.mockReset()
    availability.mockReset()
    availability.mockResolvedValue(new Map())
    vi.stubGlobal('DB_PRIMARY', { sequelize: { query } })
})

afterEach(() => vi.unstubAllGlobals())

describe('confirm mapping precheck and allocation', () => {
    it('blocks the whole order before availability when one identity has no mapping', async () => {
        seed([
            orderItem(),
            orderItem({ orderItemId: 'item-2', lengthMm: 3050, displayOrder: 2, itemCode: null }),
        ], [candidate()])

        const result = await planOrderBsoConfirmAllocation({ orderId: 123 })

        expect(result).toEqual({
            ok: false,
            order: { id: 123, orderCode: 'ORDER-123', ProjectId: 'project', bcBlanketOrderNo: 'BSO-TEST' },
            details: {
                summary: { totalItems: 2, unmappedItems: 1, displayedUnmappedItems: 1, truncated: false },
                unmappedItems: [{
                    orderItemId: 'item-2', productMasterId: 'product', productName: 'Example panel',
                    productCode: 'PANEL', displaySpecification: '600 x 3000 mm', itemCode: null, lengthMm: 3050,
                }],
            },
        })
        expect(availability).not.toHaveBeenCalled()
        expect(query).toHaveBeenCalledTimes(2)
    })

    it('does not substitute another length of the same product', async () => {
        seed([orderItem()], [candidate({ lengthMm: 3050 })])

        const result = await planOrderBsoConfirmAllocation({ orderId: 123 })

        expect(result).toMatchObject({ ok: false, details: { summary: { unmappedItems: 1 } } })
        expect(availability).not.toHaveBeenCalled()
    })

    it('counts all missing items while capping rows in saved display order', async () => {
        const count = ORDER.BSO_CONFIRM.UNMAPPED_ITEMS_LIMIT + 3
        seed(Array.from({ length: count }, (_, i) => orderItem({
            orderItemId: `item-${i + 1}`, lengthMm: 3000 + i * 50, displayOrder: i + 1,
        })), [])

        const result = await planOrderBsoConfirmAllocation({ orderId: 123 })

        if (result.ok || !('unmappedItems' in result.details)) throw new Error('Expected mapping failure')
        expect(result.details.summary).toEqual({
            totalItems: count, unmappedItems: count, displayedUnmappedItems: 20, truncated: true,
        })
        expect(result.details.unmappedItems).toHaveLength(20)
        expect(result.details.unmappedItems[19].orderItemId).toBe('item-20')
        expect(availability).not.toHaveBeenCalled()
    })

    it('reuses the existing Project, BSO number, product and active SQL filters', async () => {
        seed([orderItem()], [])

        await planOrderBsoConfirmAllocation({ orderId: 123 })

        const [sql, options] = query.mock.calls[1]
        expect(sql).toContain('pbslp.ProjectId = :projectId')
        expect(sql).toContain('pbslp.bcBlanketOrderNo = :blanketOrderNo')
        expect(sql).toContain('pbslp.ProductMasterId IN (:productMasterIds)')
        expect(sql).toContain('pbslp.isActiveFromBc = TRUE')
        expect(options.replacements).toEqual({
            projectId: 'project', blanketOrderNo: 'BSO-TEST', productMasterIds: ['product'],
        })
    })

    it('uses fresh mappings on the next confirm after synchronization', async () => {
        seed([orderItem()], [])
        expect(await planOrderBsoConfirmAllocation({ orderId: 123 })).toMatchObject({ ok: false })
        expect(availability).not.toHaveBeenCalled()

        seed([orderItem()], [candidate()])
        availability.mockResolvedValue(availableLines([[10000, 54]]))
        expect(await planOrderBsoConfirmAllocation({ orderId: 123 })).toMatchObject({ ok: true })
        expect(availability).toHaveBeenCalledTimes(1)
    })

    it('preserves FIFO allocation and the worker entry shape for fully mapped items', async () => {
        seed([orderItem()], [candidate(), candidate({ BcBlanketSalesOrderLineId: 'line-2', bcBlanketOrderLineNo: 20000 })])
        availability.mockResolvedValue(availableLines([[10000, 36], [20000, 18]]))

        const result = await planOrderBsoConfirmAllocation({ orderId: 123 })

        if (!result.ok) throw new Error('Expected successful allocation')
        expect(result.entries).toEqual([
            {
                allocationKey: 'product:3000', representativeOrderItemId: 'item-1', sourceOrderItemIds: ['item-1'],
                BcBlanketSalesOrderLineId: 'line-1', blanketOrderNo: 'BSO-TEST', blanketOrderLineNo: 10000,
                bcBlanketOrderLineItemNo: 'BC-ITEM', category: 'PANEL', quantity: 36,
                uomCode: 'M2', quantity2nd: 20, uom2ndCode: 'PC',
            },
            {
                allocationKey: 'product:3000', representativeOrderItemId: 'item-1', sourceOrderItemIds: ['item-1'],
                BcBlanketSalesOrderLineId: 'line-2', blanketOrderNo: 'BSO-TEST', blanketOrderLineNo: 20000,
                bcBlanketOrderLineItemNo: 'BC-ITEM', category: 'PANEL', quantity: 18,
                uomCode: 'M2', quantity2nd: 10, uom2ndCode: 'PC',
            },
        ])
        expect(query).toHaveBeenCalledTimes(2)
    })

    it('retains quantity shortage rather than mapping failure when matching lines exist', async () => {
        seed([orderItem()], [candidate()])
        availability.mockResolvedValue(availableLines([[10000, 18]]))

        const result = await planOrderBsoConfirmAllocation({ orderId: 123 })

        expect(result).toMatchObject({
            ok: false,
            details: {
                summary: { totalItems: 1, fulfilledItems: 0, insufficientItems: 1, displayedInsufficientItems: 1, truncated: false },
                insufficientItems: [{ requestedPcs: 30, availablePcs: 10, shortagePcs: 20 }],
            },
        })
        expect(availability).toHaveBeenCalledTimes(1)
    })

    it('treats zero/negative mapped availability as shortage, not missing mapping', async () => {
        seed([orderItem()], [candidate(), candidate({ BcBlanketSalesOrderLineId: 'line-2', bcBlanketOrderLineNo: 20000 })])
        availability.mockResolvedValue(availableLines([[10000, 0], [20000, -1]]))
        const result = await planOrderBsoConfirmAllocation({ orderId: 123 })
        expect(result).toMatchObject({ ok: false, details: { insufficientItems: [{ availablePcs: 0, shortagePcs: 30 }] } })
        expect(availability).toHaveBeenCalledOnce()
    })

    it('groups multiple local items into one final staging row per BSO line', async () => {
        // Raw saved rows model defensive/legacy input, not permission to create duplicate UI items.
        seed([orderItem({ quantity: 10 }), orderItem({ orderItemId: 'item-2', quantity: 20, displayOrder: 2 })], [candidate()])
        availability.mockResolvedValue(availableLines([[10000, 54]]))
        const result = await planOrderBsoConfirmAllocation({ orderId: 123 })
        if (!result.ok) throw new Error('Expected successful allocation')
        expect(result.entries).toHaveLength(1)
        expect(result.entries[0]).toMatchObject({ sourceOrderItemIds: ['item-1', 'item-2'], quantity: 54, quantity2nd: 30 })
    })

    it('normalizes accessory mapping length zero to the product-only identity', async () => {
        seed([orderItem({ category: 'ACCESSORY', lengthMm: null, quantity: 2, snapUnitOfMeasure: 'PC' })], [
            candidate({ lengthMm: 0, uom: 'PC', uom2nd: null }),
        ])
        availability.mockResolvedValue(availableLines([[10000, 2]]))

        const result = await planOrderBsoConfirmAllocation({ orderId: 123 })

        expect(result).toMatchObject({ ok: true, entries: [{ quantity: 2, uomCode: 'PC', allocationKey: 'product:NULL' }] })
    })
})
