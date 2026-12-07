import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import config from '../../../../src/config/AllConfig'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'
import { permissionCheckHelper } from '../../../../src/helpers/PermissionCheckHelper'
import { GetStockReportSummaryUseCase } from '../../../../src/usecases/stockReport/GetStockReportSummaryUseCase'

const actor = { id: 'trusted-account', RoleId: 'trusted-role' }
const query = { dateFrom: '2026-10-01', dateTo: '2026-10-07', timezone: 'Asia/Jakarta' }
const sql = vi.fn()
const useCase = new GetStockReportSummaryUseCase()
const initialTimezone = config.env.APP_TZ
const row = { plannedBundles: '4', scannedInBundles: '6', unknownPlannedBundles: '0', unknownScannedBundles: '0' }

beforeEach(() => {
    vi.stubGlobal('DB_PRIMARY', { sequelize: { query: sql } })
    vi.spyOn(permissionCheckHelper, 'getRolePermissionCodes').mockResolvedValue([PERMISSION_CODE.INVENTORY.STOCK_REPORT.READ])
    sql.mockReset().mockResolvedValue([row])
})
afterEach(() => {
    config.env.APP_TZ = initialTimezone
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})

describe('Stock Report period summary', () => {
    it.each([
        { planned: 4, scanned: 6, notScanned: 0, percentage: 150 },
        { planned: 5, scanned: 4, notScanned: 1, percentage: 80 },
        { planned: 3, scanned: 1, notScanned: 2, percentage: 33.33 },
        { planned: 0, scanned: 3, notScanned: 0, percentage: null },
        { planned: 0, scanned: 0, notScanned: 0, percentage: null },
        { planned: 4, scanned: 0, notScanned: 4, percentage: 0 },
    ])('maps P$planned S$scanned without backlog/cohort caps', async ({ planned, scanned, notScanned, percentage }) => {
        sql.mockResolvedValue([{ ...row, plannedBundles: String(planned), scannedInBundles: String(scanned) }])
        expect(await useCase.execute({ query: { ...query, page: 99, pageSize: 1 }, actor })).toEqual({
            plannedBundles: planned, scannedInBundles: scanned, notScannedBundles: notScanned, percentageScanned: percentage,
        })
        expect(sql).toHaveBeenCalledTimes(1)
        expect(sql.mock.calls[0][1].replacements).not.toHaveProperty('page')
    })

    it('keeps independent aggregates and historical predicates inside one bounded statement', async () => {
        await useCase.execute({ query, actor })
        const [statement, options] = sql.mock.calls[0]
        expect(statement).toContain('CROSS JOIN')
        expect(statement).toContain('COUNT(DISTINCT CASE WHEN')
        expect(statement).toContain('batch.createdAt >= :startUtc AND batch.createdAt < :endUtc')
        const [plannedStatement, scannedStatement] = statement.split('CROSS JOIN')
        expect(plannedStatement).not.toContain('b.createdAt')
        expect(scannedStatement).toContain('b.createdAt < :endUtc')
        expect(statement).toContain('m.createdAt >= :startUtc AND m.createdAt < :endUtc')
        expect(statement).toContain('source.QrBundleId = b.id AND source.createdAt < :endUtc')
        expect(statement).toContain('undoMovement.UndoOfStockMovementId = m.id AND undoMovement.createdAt < :endUtc')
        expect(statement).not.toMatch(/\btb_stock_movement\s+(?:AS\s+)?undo\b/i)
        expect(statement).toContain('m.UndoOfStockMovementId IS NULL')
        expect(statement).toContain('m.refId = b.QrBatchId')
        expect(statement).not.toContain('LIMIT')
        expect(statement).not.toContain('updatedAt')
        expect(options.replacements).toEqual({
            startUtc: '2026-09-30 17:00:00.000', endUtc: '2026-10-07 17:00:00.000',
            batchRefType: 'BATCH', inDirection: 'IN', invalidStatus: 'INVALID',
        })
    })

    it('uses APP_TZ when omitted and resolves DST calendar midnights independently', async () => {
        config.env.APP_TZ = 'Asia/Singapore'
        await useCase.execute({ query: { dateFrom: '2026-10-01', dateTo: '2026-10-01' }, actor })
        expect(sql.mock.calls[0][1].replacements).toMatchObject({ startUtc: '2026-09-30 16:00:00.000', endUtc: '2026-10-01 16:00:00.000' })
        await useCase.execute({ query: { dateFrom: '2026-03-08', dateTo: '2026-03-08', timezone: 'America/New_York' }, actor })
        expect(sql.mock.calls[1][1].replacements).toMatchObject({ startUtc: '2026-03-08 05:00:00.000', endUtc: '2026-03-09 04:00:00.000' })
    })

    it.each([
        { plannedBundles: '9007199254740992' }, { scannedInBundles: '-1' }, { scannedInBundles: '1.5' },
        { plannedBundles: null }, { plannedBundles: '' }, { plannedBundles: ' ' },
        { unknownPlannedBundles: '1' }, { unknownScannedBundles: '1' }, { unknownScannedBundles: undefined },
    ])('fails closed for unsafe counts or missing invalidation evidence %j', async (overrides) => {
        sql.mockResolvedValue([{ ...row, ...overrides }])
        await expect(useCase.execute({ query, actor })).rejects.toMatchObject({ num: 500 })
    })

    it('propagates query failure and rejects a missing aggregate instead of zero success', async () => {
        const failure = new Error('SQL failed')
        sql.mockRejectedValueOnce(failure)
        await expect(useCase.execute({ query, actor })).rejects.toBe(failure)
        sql.mockResolvedValueOnce([])
        await expect(useCase.execute({ query, actor })).rejects.toMatchObject({ num: 500 })
    })
})
