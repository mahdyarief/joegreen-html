import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'
import { permissionCheckHelper } from '../../../../src/helpers/PermissionCheckHelper'
import { ListStockReportBatchesUseCase } from '../../../../src/usecases/stockReport/ListStockReportBatchesUseCase'

const query = { dateFrom: '2026-10-01', dateTo: '2026-10-07', timezone: 'Asia/Jakarta' }
const actor = { id: 'actor', RoleId: 'role' }
const sql = vi.fn()
const useCase = new ListStockReportBatchesUseCase()
const display = (id = 'batch') => ({
    id, batchCode: 'BATCH-26100001', createdAt: '2026-10-01 01:00:00.000', totalBundles: '5', totalPieces: '25',
    itemId: 'item', itemCode: 'PANEL', ProductMasterId: 'product', lengthMm: '3000', category: 'PANEL',
    productName: 'Wall Panel', displaySpecification: null,
    actualBundles: '5', actualPieces: '25', validBundles: '4', validPieces: '20',
    stockInBundles: '3', stockInPieces: '15', unknownBundles: '0', lastStockInAt: '2026-10-02 01:00:00.000',
})

beforeEach(() => {
    vi.stubGlobal('DB_PRIMARY', { sequelize: { query: sql } })
    vi.spyOn(permissionCheckHelper, 'getRolePermissionCodes').mockResolvedValue([PERMISSION_CODE.INVENTORY.STOCK_REPORT.READ])
    sql.mockReset().mockResolvedValueOnce([{ id: 'batch' }]).mockResolvedValueOnce([{ count: '1' }]).mockResolvedValueOnce([display()])
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('Stock Report paginated historical batches', () => {
    it('maps only agreed fields and keeps original totals, historical counts and UTC timestamps', async () => {
        const result = await useCase.execute({ query, actor })
        expect(result).toEqual({
            count: 1, page: 1, pageSize: 10, pageNum: 1,
            records: [{
                id: 'batch', batchCode: 'BATCH-26100001', createdAt: '2026-10-01T01:00:00.000Z',
                Item: { id: 'item', itemCode: 'PANEL', ProductMasterId: 'product', lengthMm: 3000,
                    ProductMaster: { id: 'product', category: 'PANEL', name: 'Wall Panel', displaySpecification: null } },
                totalBundles: 5, totalPieces: 25, validBundles: 4, validPieces: 20, invalidBundles: 1, invalidPieces: 5,
                stockIn: { bundles: 3, pieces: 15, status: 'PARTIAL', statusLabel: 'Partial' },
                lastStockInAt: '2026-10-02T01:00:00.000Z',
            }],
        })
    })

    it('uses the same creation/qualifying scan UNION for page/count and enriches only page IDs', async () => {
        await useCase.execute({ query: { ...query, page: 2, pageSize: 3 }, actor })
        expect(sql).toHaveBeenCalledTimes(3)
        const [page, count, detail] = sql.mock.calls.map(([statement]) => statement as string)
        const candidateSql = (text: string) => text.slice(text.indexOf('FROM (') + 6, text.lastIndexOf(') candidate'))
        expect(candidateSql(page)).toBe(candidateSql(count))
        const [creationCandidates, olderScanCandidates] = candidateSql(page).split(/\bUNION\b/)
        expect(creationCandidates).toContain('batch.createdAt >= :startUtc AND batch.createdAt < :endUtc')
        expect(creationCandidates).not.toContain('tb_stock_movement')
        expect(olderScanCandidates).toContain('batch.createdAt < :startUtc')
        expect(olderScanCandidates).not.toContain('batch.createdAt < :endUtc')
        expect(olderScanCandidates).toContain('source.QrBundleId = b.id AND source.createdAt < :endUtc')
        expect(olderScanCandidates).not.toContain('evidence.QrBundleId')
        expect(detail).toContain('evidence.QrBundleId = b.id')
        expect(page).toContain('UNION')
        expect(page).not.toContain('UNION ALL')
        expect(page).toContain('ORDER BY candidate.createdAt DESC, candidate.id DESC LIMIT :limit OFFSET :offset')
        expect(page).toContain('batch.createdAt >= :startUtc AND batch.createdAt < :endUtc')
        expect(page).toContain('m.createdAt >= :startUtc AND m.createdAt < :endUtc')
        expect(page).not.toContain('tb_product_master')
        expect(sql.mock.calls[0][1].replacements).toMatchObject({ limit: 3, offset: 3 })
        expect(sql.mock.calls[1][1].replacements).not.toHaveProperty('offset')
        expect(sql.mock.calls[2][1].replacements.batchIds).toEqual(['batch'])
        expect(detail).toContain('WHERE b.QrBatchId IN (:batchIds)')
        expect(detail).not.toContain('b.createdAt')
        expect(detail).toContain('GROUP BY b.QrBatchId, b.id, b.piecesCount, b.status')
        expect(detail).toContain('GROUP BY flags.QrBatchId')
        expect(detail).toContain('MAX(CASE WHEN m.createdAt >= :startUtc THEN m.createdAt END)')
        expect(detail).toContain('AND m.createdAt < :endUtc')
        expect(detail).toContain('source.createdAt < :endUtc')
        expect(detail).toContain('undoMovement.createdAt < :endUtc')
        expect(detail).not.toContain('deletedAt')
        for (const statement of [page, count, detail]) {
            expect(statement).not.toMatch(/\b(INSERT|UPDATE|DELETE|FOR UPDATE)\b/i)
            expect(statement).not.toMatch(/\btb_stock_movement\s+(?:AS\s+)?undo\b/i)
        }
    })

    it.each([0, 12])('skips page enrichment on empty/beyond-last pages with total %s', async (count) => {
        sql.mockReset().mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: String(count) }])
        expect(await useCase.execute({ query: { ...query, page: 3 }, actor })).toEqual({ count, records: [], page: 3, pageSize: 10, pageNum: Math.ceil(count / 10) })
        expect(sql).toHaveBeenCalledTimes(2)
    })

    it.each([undefined, null, '-1', '9007199254740992'])('rejects unsafe total %s before page enrichment', async (count) => {
        sql.mockReset().mockResolvedValueOnce([{ id: 'batch' }]).mockResolvedValueOnce([{ count }])
        await expect(useCase.execute({ query, actor })).rejects.toMatchObject({ num: 500 })
        expect(sql).toHaveBeenCalledTimes(2)
    })

    it('keeps three data queries for 100 rows and restores page order after enrichment', async () => {
        const ids = Array.from({ length: 100 }, (_, i) => `batch-${i}`)
        sql.mockReset().mockResolvedValueOnce(ids.map((id) => ({ id })))
            .mockResolvedValueOnce([{ count: '100' }]).mockResolvedValueOnce([...ids].reverse().map(display))
        const result = await useCase.execute({ query: { ...query, pageSize: 100 }, actor })
        expect(result.records.map((row) => row.id)).toEqual(ids)
        expect(sql).toHaveBeenCalledTimes(3)
    })

    it.each([
        { actualBundles: '0', actualPieces: '0', validBundles: '0', validPieces: '0', stockInBundles: '0', stockInPieces: '0', status: 'NOT_STARTED' },
        { actualBundles: '5', actualPieces: '25', validBundles: '0', validPieces: '0', stockInBundles: '0', stockInPieces: '0', status: 'NOT_APPLICABLE' },
        { actualBundles: '5', actualPieces: '25', validBundles: '4', validPieces: '20', stockInBundles: '4', stockInPieces: '20', status: 'FULL' },
    ])('maps empty/all-invalid/full rows to $status without fabricated Last Scan', async ({ status, ...counts }) => {
        sql.mockReset().mockResolvedValueOnce([{ id: 'batch' }]).mockResolvedValueOnce([{ count: '1' }])
            .mockResolvedValueOnce([{ ...display(), ...counts, lastStockInAt: null }])
        const row = (await useCase.execute({ query, actor })).records[0]
        expect(row.stockIn.status).toBe(status)
        expect(row.lastStockInAt).toBeNull()
    })

    it.each([
        { unknownBundles: '1' }, { validBundles: '6' }, { validPieces: '26' }, { stockInPieces: '21' },
        { stockInBundles: '5' }, { totalPieces: '9007199254740992' }, { actualPieces: '-1' },
        { lastStockInAt: 'invalid' }, { createdAt: 'invalid' }, { validPieces: null },
    ])('fails closed on unsafe or unknown historical data %j', async (overrides) => {
        sql.mockReset().mockResolvedValueOnce([{ id: 'batch' }]).mockResolvedValueOnce([{ count: '1' }])
            .mockResolvedValueOnce([{ ...display(), ...overrides }])
        await expect(useCase.execute({ query, actor })).rejects.toMatchObject({ num: 500 })
    })

    it('does not silently drop a counted row with missing required display references', async () => {
        sql.mockReset().mockResolvedValueOnce([{ id: 'batch' }]).mockResolvedValueOnce([{ count: '1' }]).mockResolvedValueOnce([])
        await expect(useCase.execute({ query, actor })).rejects.toMatchObject({ num: 500 })
    })

    it('does not turn DB failure into empty success', async () => {
        const failure = new Error('SQL failed')
        sql.mockReset().mockRejectedValue(failure)
        await expect(useCase.execute({ query, actor })).rejects.toBe(failure)
    })
})
