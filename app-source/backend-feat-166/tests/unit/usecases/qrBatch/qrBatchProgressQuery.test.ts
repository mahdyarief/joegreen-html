import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Op } from 'sequelize'
import { ListQrBatchesUseCase } from '../../../../src/usecases/qrBatch/ListQrBatchesUseCase'
import { GetQrBatchUseCase } from '../../../../src/usecases/qrBatch/GetQrBatchUseCase'
import { loadQrBatchProgress } from '../../../../src/usecases/qrBatch/helpers/QrBatchProgressQueryHelper'

const id = '0198f2c1-9300-7000-8000-000000000004'
const record = { id, totalBundles: 5, totalPieces: 25, bcProductionOrderCreateStatus: null, bcProductionOrderCreateError: 'detail only' }
const batch = { ...record, toJSON: () => ({ ...record }) }
const aggregate = { batchId: id, actualBundles: '5', validBundles: '4', stockInBundles: '3', stockOutBundles: '1' }
const sql = vi.fn()
const findAll = vi.fn()
const findByPk = vi.fn()
const count = vi.fn()

beforeEach(() => {
    vi.resetAllMocks()
    findAll.mockResolvedValue([batch])
    findByPk.mockResolvedValue(batch)
    count.mockResolvedValue(1)
    sql.mockResolvedValue([aggregate])
    vi.stubGlobal('DB_PRIMARY', { QrBatch: { findAll, findByPk, count }, sequelize: { query: sql } })
})
afterEach(() => vi.unstubAllGlobals())

describe('Production Planning bounded progress reads', () => {
    it('adds one page aggregate, preserves totals/BC metadata and omits detail-only fields', async () => {
        const result = await new ListQrBatchesUseCase().execute({ page: 2, pageSize: 3, search: 'panel', ItemId: id, ProjectId: id })
        expect(findAll).toHaveBeenCalledTimes(1)
        expect(count).toHaveBeenCalledTimes(1)
        const options = findAll.mock.calls[0][0]
        expect(options).toMatchObject({ limit: 3, offset: 3, order: [['createdAt', 'DESC'], ['id', 'DESC']] })
        expect(options.where).toMatchObject({ ItemId: id, ProjectId: id })
        expect(options.where[Op.or]).toHaveLength(3)
        expect(options.where[Op.and]).toBeUndefined()
        expect(count.mock.calls[0][0].where).toBe(options.where)
        expect(sql).toHaveBeenCalledTimes(1)
        expect(sql.mock.calls[0][1].replacements).toEqual({ batchIds: [id] })
        expect(sql.mock.calls[0][0]).not.toContain('AS stockOutBundles')
        expect(result.records[0]).toMatchObject({
            totalBundles: 5, totalPieces: 25, validBundles: 4, invalidBundles: 1,
            stockIn: { bundles: 3, status: 'PARTIAL', statusLabel: 'Partial' },
            bcProductionOrderCreateStatusLabel: null,
        })
        expect(result.records[0]).not.toHaveProperty('stockOut')
        expect(result.records[0]).not.toHaveProperty('bcProductionOrderCreateError')
    })

    it.each(['NOT_STARTED', 'PARTIAL', 'FULL', 'NOT_APPLICABLE'])('applies %s to page and count before pagination', async (stockInStatus) => {
        await new ListQrBatchesUseCase().execute({ stockInStatus })
        const where = findAll.mock.calls[0][0].where
        expect(where).toBe(count.mock.calls[0][0].where)
        expect(where[Op.and].val).toContain('bundle.QrBatchId = `QrBatchModel`.id')
        expect(where[Op.and].val).toContain("bundle.status <> 'INVALID'")
        expect(where[Op.and].val).not.toContain('LIMIT')
        expect(where[Op.and].val).not.toMatch(/\btb_stock_movement\s+(?:AS\s+)?undo\b/i)
    })

    it('keeps beyond-last totals and skips aggregation on an empty page', async () => {
        findAll.mockResolvedValue([])
        count.mockResolvedValue(12)
        expect(await new ListQrBatchesUseCase().execute({ page: 3, pageSize: 10 }))
            .toEqual({ count: 12, records: [], page: 3, pageSize: 10, pageNum: 2 })
        expect(sql).not.toHaveBeenCalled()
    })

    it('keeps one aggregate read for a full 100-batch page', async () => {
        const ids = Array.from({ length: 100 }, (_, index) => `batch-${index}`)
        findAll.mockResolvedValue(ids.map((batchId) => ({ id: batchId, toJSON: () => ({ ...record, id: batchId }) })))
        count.mockResolvedValue(100)
        sql.mockResolvedValue(ids.map((batchId) => ({ ...aggregate, batchId })))
        const result = await new ListQrBatchesUseCase().execute({ pageSize: 100 })
        expect(result.records.map((batch) => batch.id)).toEqual(ids)
        expect(findAll).toHaveBeenCalledTimes(1)
        expect(count).toHaveBeenCalledTimes(1)
        expect(sql).toHaveBeenCalledTimes(1)
        expect(sql.mock.calls[0][1].replacements.batchIds).toEqual(ids)
    })

    it('loads both detail directions in one aggregate and preserves BC error text', async () => {
        const result = await new GetQrBatchUseCase().execute(id)
        expect(sql).toHaveBeenCalledTimes(1)
        expect(sql.mock.calls[0][0]).toContain('AS stockOutBundles')
        expect(result).toMatchObject({
            validBundles: 4, invalidBundles: 1, bcProductionOrderCreateError: 'detail only',
            stockIn: { bundles: 3, status: 'PARTIAL' }, stockOut: { bundles: 1, status: 'PARTIAL' },
        })
    })

    it('returns 404 without aggregating a missing detail', async () => {
        findByPk.mockResolvedValue(null)
        await expect(new GetQrBatchUseCase().execute(id)).rejects.toMatchObject({ num: 404 })
        expect(sql).not.toHaveBeenCalled()
    })

    it.each([
        { rows: [], validBundles: 0, invalidBundles: 0, status: 'NOT_STARTED' },
        { rows: [{ ...aggregate, validBundles: '0', stockInBundles: '0', stockOutBundles: '0' }], validBundles: 0, invalidBundles: 5, status: 'NOT_APPLICABLE' },
    ])('distinguishes actual empty from all-invalid bundles %j', async ({ rows, validBundles, invalidBundles, status }) => {
        sql.mockResolvedValue(rows)
        expect((await loadQrBatchProgress([id], true)).get(id)).toMatchObject({
            validBundles, invalidBundles, stockIn: { bundles: 0, status }, stockOut: { bundles: 0, status },
        })
    })

    it.each([
        { actualBundles: '9007199254740992' }, { validBundles: '6' },
        { stockInBundles: '5' }, { stockOutBundles: '-1' }, { validBundles: '' }, { validBundles: ' ' },
    ])('fails closed for unsafe or inconsistent aggregate counts %j', async (overrides) => {
        sql.mockResolvedValue([{ ...aggregate, ...overrides }])
        await expect(loadQrBatchProgress([id], true)).rejects.toMatchObject({ num: 500 })
    })

    it('uses existence milestones and excludes compensation/undone/non-BATCH movements', async () => {
        await loadQrBatchProgress([id], true)
        const query = sql.mock.calls[0][0]
        expect(query).toContain('WHERE bundle.QrBatchId IN (:batchIds)')
        expect(query).toContain('GROUP BY bundle.QrBatchId')
        expect(query).toContain('detail.BundleId = bundle.id')
        expect(query).toContain('movement.refId = bundle.QrBatchId')
        expect(query).toContain("movement.refType = 'BATCH'")
        expect(query).toContain('movement.UndoOfStockMovementId IS NULL')
        expect(query).toContain('undoMovement.UndoOfStockMovementId = movement.id')
        expect(query).not.toMatch(/\btb_stock_movement\s+(?:AS\s+)?undo\b/i)
        expect(query).toContain("movement.movementType = 'IN'")
        expect(query).toContain("movement.movementType = 'OUT'")
    })
})
