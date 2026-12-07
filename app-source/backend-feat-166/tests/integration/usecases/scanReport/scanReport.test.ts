import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { v7 as uuidv7 } from 'uuid'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'
import type { StockMovementRefType, StockMovementType } from '../../../../src/constants/AppConstants'
import { listScanHistoryUseCase } from '../../../../src/usecases/scanReport/ListScanHistoryUseCase'
import { listScanReportUsersDropdownUseCase } from '../../../../src/usecases/dropdown/ListScanReportUsersDropdownUseCase'
import { assignPermissionToRole, createTestInternalAccount, createTestRole } from '../../../fixtures'
import { createInventoryReadFixture } from '../../../fixtures/inventoryRead'

const permission = PERMISSION_CODE.INVENTORY.SCAN_REPORT
const stockPermission = PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT
let allRoleId: string
let ownRoleId: string
let noneRoleId: string
let stockInRoleId: string
let stockOutRoleId: string
let bothStockRoleId: string
let allActor: { id: string; RoleId: string }
let ownActor: { id: string; RoleId: string }
let batch: { id: string; batchCode: string; ItemId: string }
let bundleIds: string[]
let fixture: Awaited<ReturnType<typeof createInventoryReadFixture>>
let productDeleted = false
let ownRoleChanged = false
const query = { dateFrom: '2096-03-12', dateTo: '2096-03-12', timezone: 'Asia/Jakarta' }

/** Assign an already-seeded permission without reseeding RBAC or bypassing scope evaluation. */
async function grant(roleId: string, code: string) {
    const entry = await DB_PRIMARY.Permission.findOne({ where: { code } })
    if (!entry) throw new Error(`Missing seeded permission: ${code}`)
    await assignPermissionToRole(roleId, entry.id)
}

/**
 * Build ledger/detail fixtures directly so read assertions do not depend on stock or BC workflows.
 * Optional actor, timestamp, reference and compensation overrides exercise historical inclusion rules.
 */
async function movement(options: {
    actorId?: string | null; ids?: string[]; time?: string; type?: StockMovementType;
    refType?: StockMovementRefType; undoOf?: number; piecesCount?: number;
} = {}) {
    return fixture.movement(batch, options.ids ?? bundleIds, {
        ...options, actorId: options.actorId === undefined ? ownActor.id : options.actorId,
        createdAt: options.time ?? '2096-03-12T01:00:00Z',
    })
}

describe('Scan report real SQL', () => {
    beforeAll(async () => {
        // tests/setup.ts owns the one-time RBAC baseline. Do not reseed or truncate it here.
        const allRole = await createTestRole()
        const ownRole = await createTestRole()
        const noneRole = await createTestRole()
        allRoleId = allRole.id
        ownRoleId = ownRole.id
        noneRoleId = noneRole.id
        await grant(allRoleId, permission.READ_ALL)
        await grant(allRoleId, permission.READ_OWN)
        await grant(ownRoleId, permission.READ_OWN)
        await grant(ownRoleId, stockPermission.STOCK_IN)
        const stockInRole = await createTestRole()
        const stockOutRole = await createTestRole()
        const bothStockRole = await createTestRole()
        stockInRoleId = stockInRole.id
        stockOutRoleId = stockOutRole.id
        bothStockRoleId = bothStockRole.id
        // Operators can be filter options without access to the report itself.
        await grant(stockInRoleId, stockPermission.STOCK_IN)
        await grant(stockOutRoleId, stockPermission.STOCK_OUT)
        await grant(bothStockRoleId, stockPermission.STOCK_IN)
        await grant(bothStockRoleId, stockPermission.STOCK_OUT)
        const all = await createTestInternalAccount({ RoleId: allRoleId })
        const own = await createTestInternalAccount({ RoleId: ownRoleId })
        allActor = { id: all.id, RoleId: allRoleId }
        ownActor = { id: own.id, RoleId: ownRoleId }
        fixture = await createInventoryReadFixture('SR', 'Scan report panel')
    })

    beforeEach(async () => {
        const created = await fixture.batch(['QR_GENERATED', 'QR_GENERATED'], { createdAt: '2096-03-11T00:00:00Z' })
        batch = created
        bundleIds = created.bundleIds.sort()
    })
    afterEach(async () => {
        if (productDeleted) {
            await DB_PRIMARY.ProductMaster.restore({ where: { id: fixture.productId } })
            productDeleted = false
        }
        if (ownRoleChanged) {
            await DB_PRIMARY.Account.update({ RoleId: ownRoleId }, { where: { id: ownActor.id } })
            ownRoleChanged = false
        }
        await fixture?.clear()
    })

    it('counts bundle activities, excludes compensation/other references and retains originals after undo', async () => {
        const original = await movement()
        await movement({ type: 'OUT', undoOf: Number(original.id) })
        await movement({ type: 'OUT' })
        await movement({ type: 'IN' })
        await movement({ refType: 'REPACKING' })
        await movement({ refType: 'ORDER_ITEM' })
        await movement({ refType: 'MANUAL' })
        const scoped = { ...query, userId: ownActor.id, pageSize: 1 }
        const first = await listScanHistoryUseCase.execute({ query: scoped, actor: allActor })
        const second = await listScanHistoryUseCase.execute({ query: { ...scoped, page: 2 }, actor: allActor })
        expect(first.count).toBe(6)
        expect(first.pageNum).toBe(6)
        expect(first.records[0].movementType).toBe('IN')
        expect(first.records[0].activityId).toBeGreaterThan(second.records[0].activityId)
        expect(first.records[0].movementId).toBe(second.records[0].movementId)
        const all = await listScanHistoryUseCase.execute({ query: { ...scoped, pageSize: 100 }, actor: allActor })
        expect(all.records.filter((row) => row.movementId === Number(original.id))).toHaveLength(2)
        expect(new Set(all.records.map((row) => row.bundle.id)).size).toBe(2)
        expect(all.records.every((row) => row.piecesCount === 5)).toBe(true)
        for (const id of bundleIds) expect(all.records.filter((row) => row.bundle.id === id)).toHaveLength(3)
        const beyond = await listScanHistoryUseCase.execute({ query: { ...scoped, page: 7 }, actor: allActor })
        expect(beyond).toMatchObject({ count: 6, pageNum: 6, records: [] })
    })

    it('enforces Own, supports All/specific and returns empty for unknown UUIDs', async () => {
        await movement()
        await movement({ actorId: allActor.id, type: 'OUT' })
        const own = await listScanHistoryUseCase.execute({ query, actor: ownActor })
        expect(own.count).toBe(2)
        expect(own.records.every((row) => row.user?.id === ownActor.id)).toBe(true)
        await expect(listScanHistoryUseCase.execute({ query: { ...query, userId: allActor.id }, actor: ownActor })).rejects.toMatchObject({ num: 403 })
        await expect(listScanHistoryUseCase.execute({ query, actor: { ...ownActor, RoleId: noneRoleId } })).rejects.toMatchObject({ num: 403 })
        const specific = await listScanHistoryUseCase.execute({ query: { ...query, userId: allActor.id }, actor: allActor })
        expect(specific.count).toBe(2)
        expect(specific.records.every((row) => row.user?.id === allActor.id)).toBe(true)
        const all = await listScanHistoryUseCase.execute({ query: { ...query, pageSize: 100 }, actor: allActor })
        expect(all.records.some((row) => row.user?.id === ownActor.id)).toBe(true)
        expect(all.records.some((row) => row.user?.id === allActor.id)).toBe(true)
        expect(await listScanHistoryUseCase.execute({ query: { ...query, userId: uuidv7() }, actor: allActor }))
            .toMatchObject({ count: 0, records: [], pageNum: 0 })
    })

    it('returns each activity PCS snapshot after undo and invalidation, not header or live bundle quantity', async () => {
        const original = await movement({ piecesCount: 5 })
        const next = await movement({ ids: [bundleIds[0]], type: 'OUT', piecesCount: 7 })
        await movement({ type: 'OUT', undoOf: Number(original.id), piecesCount: 5 })
        await movement({ refType: 'REPACKING', piecesCount: 11 })
        await DB_PRIMARY.QrBundle.update({ piecesCount: 99, status: 'INVALID' }, { where: { id: bundleIds } })
        const result = await listScanHistoryUseCase.execute({ query: { ...query, userId: ownActor.id }, actor: allActor })
        expect(result.count).toBe(3)
        const originalRows = result.records.filter((row) => row.movementId === Number(original.id))
        expect(originalRows).toHaveLength(2)
        expect(originalRows.every((row) => row.piecesCount === 5)).toBe(true)
        expect(originalRows.every((row) => row.item.name === 'Scan report panel')).toBe(true)
        expect(result.records[0]).toMatchObject({ movementId: Number(next.id), movementType: 'OUT', piecesCount: 7 })
        const own = await listScanHistoryUseCase.execute({ query, actor: ownActor })
        expect(own.records).toEqual(result.records)
    })

    it.each([
        { timezone: 'Asia/Jakarta', hour: '17' },
        { timezone: 'Asia/Kuala_Lumpur', hour: '16' },
        { timezone: 'Asia/Singapore', hour: '16' },
    ])('uses inclusive start/exclusive end for $timezone', async ({ timezone, hour }) => {
        const start = `2096-03-11T${hour}:00:00.000Z`
        const end = `2096-03-12T${hour}:00:00.000Z`
        await movement({ ids: [bundleIds[0]], time: new Date(new Date(start).getTime() - 1000).toISOString() })
        const included = await movement({ ids: [bundleIds[0]], time: start })
        await movement({ ids: [bundleIds[0]], time: end })
        const result = await listScanHistoryUseCase.execute({ query: { ...query, timezone, userId: ownActor.id }, actor: allActor })
        expect(result.count).toBe(1)
        expect(result.records[0].movementId).toBe(Number(included.id))
        expect(result.records[0].createdAt).toBe(start)
    })

    it('retains deleted actors/roles/products and ignores current bundle state', async () => {
        const role = await createTestRole()
        await grant(role.id, permission.READ_OWN)
        await grant(role.id, stockPermission.STOCK_IN)
        const account = await createTestInternalAccount({ RoleId: role.id })
        await movement({ actorId: account.id })
        await DB_PRIMARY.Account.update({ fullName: 'Current scan actor', status: 'INACTIVE' }, { where: { id: account.id } })
        await DB_PRIMARY.Role.update({ name: `Scan role ${role.id}` }, { where: { id: role.id } })
        await DB_PRIMARY.Account.destroy({ where: { id: account.id } })
        await DB_PRIMARY.Role.destroy({ where: { id: role.id } })
        const item = await DB_PRIMARY.Item.findByPk(batch.ItemId)
        productDeleted = true
        await DB_PRIMARY.ProductMaster.destroy({ where: { id: item!.ProductMasterId } })
        const result = await listScanHistoryUseCase.execute({ query: { ...query, userId: account.id }, actor: allActor })
        expect(result.count).toBe(2)
        expect(result.records[0].user).toEqual({ id: account.id, fullName: 'Current scan actor', roleName: `Scan role ${role.id}` })
        expect(result.records[0].item.name).toEqual(expect.any(String))
        // The ledger fixtures do not change GENERATED bundles to IN_STOCK.
        expect(result.records.map((row) => row.bundle.id).sort()).toEqual([...bundleIds].sort())
        expect(await listScanReportUsersDropdownUseCase.execute({ query: { userId: account.id }, actor: allActor })).toEqual([])
    })

    it('returns null actor without dropping a historical activity', async () => {
        const entry = await movement({ actorId: null, ids: [bundleIds[0]], time: '2096-04-01T01:00:00Z' })
        const result = await listScanHistoryUseCase.execute({ query: { ...query, dateFrom: '2096-04-01', dateTo: '2096-04-01', pageSize: 100 }, actor: allActor })
        expect(result.records.find((row) => row.movementId === Number(entry.id))?.user).toBeNull()
    })

    it('keeps historical actors readable after they lose stock and report permissions', async () => {
        await movement()
        ownRoleChanged = true
        await DB_PRIMARY.Account.update({ RoleId: noneRoleId }, { where: { id: ownActor.id } })
        const result = await listScanHistoryUseCase.execute({ query: { ...query, userId: ownActor.id }, actor: allActor })
        expect(result.count).toBe(2)
        expect(result.records.every((row) => row.user?.id === ownActor.id)).toBe(true)
        expect(await listScanReportUsersDropdownUseCase.execute({ query: { userId: ownActor.id }, actor: allActor })).toEqual([])
    })

    it('deduplicates Stock In+Out operators without report access and combines search with lookup', async () => {
        const name = `Scan option %_! ${uuidv7()}`
        const account = await createTestInternalAccount({ RoleId: bothStockRoleId, fullName: name })
        const result = await listScanReportUsersDropdownUseCase.execute({ query: { search: name }, actor: allActor })
        expect(result).toEqual([{ id: account.id, fullName: name }])
        expect(await listScanReportUsersDropdownUseCase.execute({ query: { userId: account.id, search: 'no matching name' }, actor: allActor })).toEqual([])
        expect(await listScanReportUsersDropdownUseCase.execute({ query: { userId: account.id }, actor: allActor })).toEqual(result)
        await expect(listScanReportUsersDropdownUseCase.execute({ query: {}, actor: ownActor })).rejects.toMatchObject({ num: 403 })
    })

    it('excludes inactive, deleted, unpermitted and external roles and keeps deterministic name ordering', async () => {
        const prefix = `Scan eligibility ${uuidv7()}`
        const name = `${prefix} same`
        const first = await createTestInternalAccount({ RoleId: stockInRoleId, fullName: name })
        const second = await createTestInternalAccount({ RoleId: stockOutRoleId, fullName: name })
        await createTestInternalAccount({ RoleId: stockInRoleId, fullName: `${prefix} inactive`, status: 'INACTIVE' })
        await createTestInternalAccount({ RoleId: noneRoleId, fullName: `${prefix} unpermitted` })
        const reportOnly = await createTestInternalAccount({ RoleId: allRoleId, fullName: `${prefix} report only` })
        const ownOnlyRole = await createTestRole()
        await grant(ownOnlyRole.id, permission.READ_OWN)
        const ownReportOnly = await createTestInternalAccount({ RoleId: ownOnlyRole.id, fullName: `${prefix} own report only` })
        const deleted = await createTestInternalAccount({ RoleId: stockInRoleId, fullName: `${prefix} deleted` })
        await DB_PRIMARY.Account.destroy({ where: { id: deleted.id } })
        const externalRole = await createTestRole()
        await grant(externalRole.id, stockPermission.STOCK_IN)
        await createTestInternalAccount({ RoleId: externalRole.id, fullName: `${prefix} external` })
        // Persist an invalid legacy assignment deliberately to exercise the query's INTERNAL guard.
        await DB_PRIMARY.Role.update({ roleType: 'EXTERNAL' }, { where: { id: externalRole.id } })
        const deletedRole = await createTestRole()
        await grant(deletedRole.id, stockPermission.STOCK_OUT)
        await createTestInternalAccount({ RoleId: deletedRole.id, fullName: `${prefix} deleted role` })
        await DB_PRIMARY.Role.destroy({ where: { id: deletedRole.id } })
        const result = await listScanReportUsersDropdownUseCase.execute({ query: { search: prefix }, actor: allActor })
        expect(result.map((row) => row.id)).toEqual([first.id, second.id].sort())
        expect(await listScanReportUsersDropdownUseCase.execute({ query: { search: prefix, pageSize: 1 }, actor: allActor })).toEqual([result[0]])
        for (const userId of [deleted.id, reportOnly.id, ownReportOnly.id, uuidv7()]) {
            expect(await listScanReportUsersDropdownUseCase.execute({ query: { userId }, actor: allActor })).toEqual([])
        }
    })
})
