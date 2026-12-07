import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import config from '../../../../src/config/AllConfig'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'
import { permissionCheckHelper } from '../../../../src/helpers/PermissionCheckHelper'
import { ListScanHistoryUseCase } from '../../../../src/usecases/scanReport/ListScanHistoryUseCase'
import { ListScanReportUsersDropdownUseCase } from '../../../../src/usecases/dropdown/ListScanReportUsersDropdownUseCase'

const permission = PERMISSION_CODE.INVENTORY.SCAN_REPORT
const actor = { id: '0198f2c1-9300-7000-8000-abcdef000001', RoleId: 'role' }
const otherId = '0198f2c1-9300-7000-8000-abcdef000002'
const query = { dateFrom: '2026-10-18', dateTo: '2026-10-18', timezone: 'Asia/Jakarta' }
const history = new ListScanHistoryUseCase()
const dropdown = new ListScanReportUsersDropdownUseCase()
const sql = vi.fn()
const originalRbac = config.env.RBAC_ENFORCEMENT
const originalDefault = config.env.DROPDOWN_DEFAULT_PAGE_SIZE
const originalTimezone = config.env.APP_TZ
/** Model SQL driver string IDs and zone-less UTC datetime values at the read boundary. */
const pageRow = (id = 1) => ({ activityId: String(id), movementId: '50', createdAt: '2026-10-18 01:00:00.000', movementType: 'IN' })
/** Include an extra sensitive attribute to verify explicit response mapping cannot leak it. */
const detailRow = (id = 1) => ({
    activityId: String(id), piecesCount: '5', userId: actor.id, fullName: 'Rian', roleName: 'Current role',
    bundleId: 'bundle', bundleCode: 'BUNDLE-1', batchId: 'batch', batchCode: 'BATCH-1',
    itemId: 'item', itemCode: 'ITEM-1', itemName: 'Panel', password: 'must-not-leak',
})

// Keep permission resolution real while isolating database reads and their order/count.
beforeEach(() => {
    sql.mockReset()
    vi.stubGlobal('DB_PRIMARY', { sequelize: { query: sql } })
    vi.spyOn(permissionCheckHelper, 'getRolePermissionCodes').mockResolvedValue([permission.READ_ALL])
    sql.mockResolvedValueOnce([pageRow()]).mockResolvedValueOnce([{ count: '1' }]).mockResolvedValueOnce([detailRow()])
})
// Restore mutable configuration and globals so scope/timezone cases cannot affect later tests.
afterEach(() => {
    config.env.RBAC_ENFORCEMENT = originalRbac
    config.env.DROPDOWN_DEFAULT_PAGE_SIZE = originalDefault
    config.env.APP_TZ = originalTimezone
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})

describe('Scan history query and response', () => {
    it('uses the same population for page/count and enriches only the page', async () => {
        const result = await history.execute({ query, actor })
        expect(sql).toHaveBeenCalledTimes(3)
        for (const index of [0, 1]) {
            const [statement, options] = sql.mock.calls[index]
            expect(statement).toContain('JOIN tb_stock_movement_bundle d ON d.StockMovementId = m.id')
            expect(statement).toContain('m.refType = :refType')
            expect(statement).toContain('m.UndoOfStockMovementId IS NULL')
            expect(statement).toContain('m.createdAt >= :startUtc AND m.createdAt < :endUtc')
            expect(options.replacements).toMatchObject({
                refType: 'BATCH', startUtc: '2026-10-17 17:00:00.000', endUtc: '2026-10-18 17:00:00.000',
            })
            expect(statement).not.toContain('m.CreatedByAccountId = :actorId')
            expect(statement).not.toContain('deletedAt')
            expect(statement).not.toContain('status')
        }
        expect(sql.mock.calls[0][0]).toContain('ORDER BY m.createdAt DESC, m.id DESC, d.id DESC')
        expect(sql.mock.calls[0][1].replacements).toMatchObject({ limit: 10, offset: 0 })
        expect(sql.mock.calls[1][0]).not.toContain('tb_account')
        expect(sql.mock.calls[2][0]).toContain('LEFT JOIN tb_account')
        expect(sql.mock.calls[2][0]).toContain('LEFT JOIN tb_role')
        expect(sql.mock.calls[2][0]).toContain('d.piecesCount')
        expect(sql.mock.calls[2][0]).not.toContain('b.piecesCount')
        expect(sql.mock.calls[2][0]).not.toContain('m.qty')
        expect(sql.mock.calls[2][0]).not.toContain('deletedAt')
        expect(sql.mock.calls[2][1].replacements).toEqual({ activityIds: [1] })
        expect(result).toEqual({
            count: 1, page: 1, pageSize: 10, pageNum: 1,
            records: [{ activityId: 1, movementId: 50, createdAt: '2026-10-18T01:00:00.000Z', movementType: 'IN', piecesCount: 5,
                user: { id: actor.id, fullName: 'Rian', roleName: 'Current role' },
                bundle: { id: 'bundle', bundleCode: 'BUNDLE-1' }, batch: { id: 'batch', batchCode: 'BATCH-1' },
                item: { id: 'item', itemCode: 'ITEM-1', name: 'Panel' } }],
        })
    })

    it.each([1, 100])('keeps three report queries for %s activities and restores page order', async (size) => {
        sql.mockReset().mockResolvedValueOnce(Array.from({ length: size }, (_, i) => pageRow(i + 1)))
            .mockResolvedValueOnce([{ count: String(size) }])
            .mockResolvedValueOnce(Array.from({ length: size }, (_, i) => detailRow(size - i)))
        const result = await history.execute({ query: { ...query, pageSize: 100 }, actor })
        expect(sql).toHaveBeenCalledTimes(3)
        expect(result.records.map((row) => row.activityId)).toEqual(Array.from({ length: size }, (_, i) => i + 1))
    })

    it.each([0, 5, 65535, '5'])('maps valid snapshot quantity %s without extra reads', async (piecesCount) => {
        sql.mockReset().mockResolvedValueOnce([pageRow()]).mockResolvedValueOnce([{ count: '1' }])
            .mockResolvedValueOnce([{ ...detailRow(), piecesCount, currentBundlePieces: 99, movementQty: 250 }])
        const result = await history.execute({ query, actor })
        expect(result.records[0].piecesCount).toBe(Number(piecesCount))
        expect(result.records[0]).not.toHaveProperty('currentBundlePieces')
        expect(result.records[0]).not.toHaveProperty('movementQty')
        expect(sql).toHaveBeenCalledTimes(3)
    })

    it.each([undefined, null, '', -1, 1.5, 65536, 'invalid', NaN, Infinity, '9007199254740992'])
        ('fails closed for invalid activity snapshot quantity %s', async (piecesCount) => {
            sql.mockReset().mockResolvedValueOnce([pageRow()]).mockResolvedValueOnce([{ count: '1' }])
                .mockResolvedValueOnce([{ ...detailRow(), piecesCount }])
            await expect(history.execute({ query, actor })).rejects.toMatchObject({ num: 500 })
        })

    it.each([0, 11])('skips enrichment for empty pages while preserving count %s', async (count) => {
        sql.mockReset().mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: String(count) }])
        expect(await history.execute({ query: { ...query, page: 3 }, actor })).toEqual({
            count, records: [], page: 3, pageSize: 10, pageNum: Math.ceil(count / 10),
        })
        expect(sql).toHaveBeenCalledTimes(2)
        expect(sql.mock.calls[0][1].replacements.offset).toBe(20)
    })

    it.each(['Asia/Kuala_Lumpur', 'Asia/Singapore'])('resolves %s date boundaries to UTC', async (timezone) => {
        await history.execute({ query: { ...query, timezone }, actor })
        expect(sql.mock.calls[0][1].replacements).toMatchObject({
            startUtc: '2026-10-17 16:00:00.000', endUtc: '2026-10-18 16:00:00.000',
        })
    })

    it('uses configured APP_TZ when timezone is omitted', async () => {
        config.env.APP_TZ = 'Asia/Singapore'
        await history.execute({ query: { dateFrom: query.dateFrom, dateTo: query.dateTo }, actor })
        expect(sql.mock.calls[0][1].replacements).toMatchObject({
            startUtc: '2026-10-17 16:00:00.000', endUtc: '2026-10-18 16:00:00.000',
        })
    })

    it('resolves DST midnights independently instead of assuming a 24-hour day', async () => {
        await history.execute({ query: { dateFrom: '2026-03-08', dateTo: '2026-03-08', timezone: 'America/New_York' }, actor })
        expect(sql.mock.calls[0][1].replacements).toMatchObject({
            startUtc: '2026-03-08 05:00:00.000', endUtc: '2026-03-09 04:00:00.000',
        })
    })

    it.each([null, 'New role'])('returns current nullable role %s and UTC Date values', async (roleName) => {
        sql.mockReset().mockResolvedValueOnce([{ ...pageRow(), createdAt: new Date('2026-10-18T01:00:00Z') }])
            .mockResolvedValueOnce([{ count: 1 }]).mockResolvedValueOnce([{ ...detailRow(), roleName }])
        const result = await history.execute({ query, actor })
        expect(result.records[0].user?.roleName).toBe(roleName)
        expect(result.records[0].createdAt).toBe('2026-10-18T01:00:00.000Z')
    })

    it('maps unrecorded actors to null', async () => {
        sql.mockReset().mockResolvedValueOnce([pageRow()]).mockResolvedValueOnce([{ count: '1' }])
            .mockResolvedValueOnce([{ ...detailRow(), userId: null, fullName: null, roleName: null }])
        expect((await history.execute({ query, actor })).records[0].user).toBeNull()
    })

    it.each(['count', 'activityId', 'movementId', 'createdAt', 'missingDetail'])('fails closed for invalid %s', async (field) => {
        const row = { ...pageRow(), ...(field === 'activityId' || field === 'movementId' ? { [field]: '9007199254740992' } : {}) }
        if (field === 'createdAt') row.createdAt = 'invalid'
        sql.mockReset().mockResolvedValueOnce([row])
            .mockResolvedValueOnce([{ count: field === 'count' ? '9007199254740992' : '1' }])
            .mockResolvedValueOnce(field === 'missingDetail' ? [] : [detailRow()])
        await expect(history.execute({ query, actor })).rejects.toMatchObject({ num: 500 })
    })
})

describe('Scan report access', () => {
    it.each([undefined, actor.id, actor.id.toUpperCase()])('restricts Own with userId %s to the trusted account', async (userId) => {
        vi.mocked(permissionCheckHelper.getRolePermissionCodes).mockResolvedValue([permission.READ_OWN])
        await history.execute({ query: { ...query, userId, actor: { id: otherId }, permissions: [permission.READ_ALL] }, actor })
        for (const index of [0, 1]) {
            expect(sql.mock.calls[index][0]).toContain('m.CreatedByAccountId = :actorId')
            expect(sql.mock.calls[index][1].replacements.actorId).toBe(actor.id)
        }
    })

    it('gives All precedence and permits historical UUID filters', async () => {
        vi.mocked(permissionCheckHelper.getRolePermissionCodes).mockResolvedValue([permission.READ_OWN, permission.READ_ALL])
        await history.execute({ query: { ...query, userId: otherId }, actor })
        expect(sql.mock.calls[0][1].replacements.actorId).toBe(otherId)
    })

    it.each([true, false])('denies foreign Own and missing permissions even with RBAC enforcement %s', async (enabled) => {
        config.env.RBAC_ENFORCEMENT = enabled
        vi.mocked(permissionCheckHelper.getRolePermissionCodes).mockResolvedValue([permission.READ_OWN])
        await expect(history.execute({ query: { ...query, userId: otherId }, actor })).rejects.toMatchObject({ num: 403 })
        vi.mocked(permissionCheckHelper.getRolePermissionCodes).mockResolvedValue([])
        await expect(history.execute({ query, actor })).rejects.toMatchObject({ num: 403 })
        expect(sql).not.toHaveBeenCalled()
    })

    it('denies missing trusted actor context', async () => {
        await expect(history.execute({ query, actor: undefined! })).rejects.toMatchObject({ num: 403 })
        expect(sql).not.toHaveBeenCalled()
    })

    it('returns validation 422 before any report SQL', async () => {
        await expect(history.execute({ query: { ...query, timezone: '+07:00' }, actor })).rejects.toMatchObject({ num: 422 })
        expect(sql).not.toHaveBeenCalled()
    })
})

describe('Scan report user dropdown', () => {
    beforeEach(() => { sql.mockReset().mockResolvedValue([{ id: actor.id, fullName: 'Rian', roleName: 'private' }]) })

    it('uses one bounded duplicate-safe eligibility query and returns names only', async () => {
        config.env.DROPDOWN_DEFAULT_PAGE_SIZE = 25
        expect(await dropdown.execute({ query: {}, actor })).toEqual([{ id: actor.id, fullName: 'Rian' }])
        expect(sql).toHaveBeenCalledTimes(1)
        const [statement, options] = sql.mock.calls[0]
        expect(statement).toContain('a.status = :status AND a.deletedAt IS NULL')
        expect(statement).toContain('r.roleType = :roleType AND r.deletedAt IS NULL')
        expect(statement).toContain('AND EXISTS (')
        expect(statement).toContain('ORDER BY a.fullName ASC, a.id ASC')
        expect(options.replacements).toEqual({ status: 'ACTIVE', roleType: 'INTERNAL',
            permissionCodes: [PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_IN, PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_OUT], limit: 25 })
    })

    it('combines selected UUID with escaped literal name search and explicit limit', async () => {
        await dropdown.execute({ query: { userId: otherId, search: '  A%_!  ', pageSize: '5' }, actor })
        expect(sql.mock.calls[0][0]).toContain('AND a.id = :userId')
        expect(sql.mock.calls[0][0]).toContain("AND a.fullName LIKE :search ESCAPE '!'")
        expect(sql.mock.calls[0][1].replacements).toMatchObject({ userId: otherId, search: '%A!%!_!!%', limit: 5 })
    })

    it('omits blank search and preserves an empty selected-option result', async () => {
        sql.mockResolvedValue([])
        expect(await dropdown.execute({ query: { search: '   ', userId: otherId }, actor })).toEqual([])
        expect(sql.mock.calls[0][0]).not.toContain('LIKE')
        expect(sql.mock.calls[0][1].replacements).not.toHaveProperty('search')
    })

    it.each([{ codes: [permission.READ_OWN] }, { codes: [] }])('denies non-All codes $codes before querying accounts', async ({ codes }) => {
        config.env.RBAC_ENFORCEMENT = false
        vi.mocked(permissionCheckHelper.getRolePermissionCodes).mockResolvedValue(codes)
        await expect(dropdown.execute({ query: {}, actor })).rejects.toMatchObject({ num: 403 })
        expect(sql).not.toHaveBeenCalled()
    })

    it('rejects malformed selected UUID before querying', async () => {
        await expect(dropdown.execute({ query: { userId: 'invalid' }, actor })).rejects.toMatchObject({ num: 422 })
        expect(sql).not.toHaveBeenCalled()
    })
})
