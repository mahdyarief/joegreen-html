import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { GetStockReportSummaryUseCase } from '../../../../src/usecases/stockReport/GetStockReportSummaryUseCase'
import { ListStockReportBatchesUseCase } from '../../../../src/usecases/stockReport/ListStockReportBatchesUseCase'
import { assignPermissionToRole, createTestInternalAccount, createTestRole, ROLE_ID } from '../../../fixtures'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'
import type { StockMovementRefType, StockMovementType } from '../../../../src/constants/AppConstants'
import { createInventoryReadFixture, type InventoryReadBatch } from '../../../fixtures/inventoryRead'

const report = new GetStockReportSummaryUseCase()
const listReport = new ListStockReportBatchesUseCase()
let actor: { id: string; RoleId: string }
let reportOnlyActor: { id: string; RoleId: string }
let scanOnlyActor: { id: string; RoleId: string }
let itemId: string
let fixture: Awaited<ReturnType<typeof createInventoryReadFixture>>
type Batch = InventoryReadBatch
let olderBatch: Batch
let currentBatch: Batch
let resultBatch: Batch
let emptyBatch: Batch
let invalidBatch: Batch
let mixedBatch: Batch
let midnightBatch: Batch

/** Dedicated read fixtures; never invoke stock/adjustment/queue writers to prepare aggregates. */
async function batch(time: string, size: number): Promise<Batch> {
    return fixture.batch(Array.from({ length: size }, () => 'QR_GENERATED' as const), { createdAt: time })
}

async function scan(owner: Batch, ids: string[], time: string, options: {
    type?: StockMovementType; refType?: StockMovementRefType; undoOf?: number
} = {}) {
    const movement = await fixture.movement(owner, ids, { ...options, actorId: actor.id, createdAt: time })
    return Number(movement.id)
}

async function invalidate(owner: Batch, ids: string[], time: string) {
    await fixture.invalidate(owner, ids, actor.id, time)
}

const summary = (from: string, to = from, timezone = 'UTC') => report.execute({
    actor, query: { dateFrom: from, dateTo: to, timezone },
})
const list = (from: string, to = from, page = 1, pageSize = 10) => listReport.execute({
    actor, query: { dateFrom: from, dateTo: to, timezone: 'UTC', page, pageSize },
})

describe('Stock Report period summary and batches real SQL', () => {
    afterAll(async () => { await fixture?.clear() })

    beforeAll(async () => {
        // Isolated LOCAL test DB only. Fixed, disjoint future periods keep fixtures out of other read suites.
        // No global truncation or per-test RBAC reseeding; setup.ts owns the permission catalog.
        const account = await createTestInternalAccount({ RoleId: ROLE_ID.ADMIN })
        actor = { id: account.id, RoleId: ROLE_ID.ADMIN }
        const actors: Array<{ id: string; RoleId: string }> = []
        for (const code of [PERMISSION_CODE.INVENTORY.STOCK_REPORT.READ, PERMISSION_CODE.INVENTORY.SCAN_REPORT.READ_OWN]) {
            const role = await createTestRole()
            const permission = await DB_PRIMARY.Permission.findOne({ where: { code } })
            if (!permission) throw new Error(`Missing seeded permission: ${code}`)
            await assignPermissionToRole(role.id, permission.id)
            const user = await createTestInternalAccount({ RoleId: role.id })
            actors.push({ id: user.id, RoleId: role.id })
        }
        ;[reportOnlyActor, scanOnlyActor] = actors
        fixture = await createInventoryReadFixture('ST', 'Stock Report panel')
        itemId = fixture.itemId
        const old = await batch('2078-09-30T01:00:00Z', 5)
        const today = await batch('2078-10-02T01:00:00Z', 4)
        olderBatch = old
        currentBatch = today
        await batch('2078-10-05T01:00:00Z', 2)
        const result = await batch('2078-10-06T01:00:00Z', 1)
        resultBatch = result
        emptyBatch = await batch('2078-10-09T01:00:00Z', 0)
        await scan(old, old.bundleIds.slice(0, 3), '2078-10-02T02:00:00Z')
        await scan(old, [old.bundleIds[0]], '2078-10-02T03:00:00Z')
        const undone = await scan(today, today.bundleIds.slice(0, 3), '2078-10-02T04:00:00Z')
        await scan(old, [old.bundleIds[0]], '2078-10-03T01:00:00Z', { type: 'OUT' })
        await scan(old, [...old.bundleIds.slice(3), old.bundleIds[0]], '2078-10-04T01:00:00Z')
        await invalidate(old, [old.bundleIds[0]], '2078-10-06T01:00:00Z')
        await scan(result, result.bundleIds, '2078-10-06T02:00:00Z', { refType: 'REPACKING' })
        await scan(today, today.bundleIds.slice(0, 3), '2078-10-07T01:00:00Z', { type: 'OUT', undoOf: undone })
        await scan(result, result.bundleIds, '2078-10-08T01:00:00Z')
        const allInvalid = await batch('2078-10-08T01:00:00Z', 2)
        invalidBatch = allInvalid
        await invalidate(allInvalid, allInvalid.bundleIds, '2078-10-08T02:00:00Z')
        const unknown = await batch('2088-01-01T01:00:00Z', 1)
        await DB_PRIMARY.QrBundle.update({ status: 'INVALID' }, { where: { id: unknown.bundleIds } })
        await scan(unknown, unknown.bundleIds, '2088-01-02T01:00:00Z')
        await batch('2080-01-01T16:30:00Z', 1)
        await batch('2080-01-02T16:30:00Z', 1)
        const boundary = await batch('2082-01-01T00:00:00Z', 2)
        const boundaryIn = await scan(boundary, [boundary.bundleIds[0]], '2082-01-01T00:00:00Z')
        for (const refType of ['MANUAL', 'ORDER_ITEM', 'REPACKING'] as const) {
            await scan(boundary, [boundary.bundleIds[1]], '2082-01-01T01:00:00Z', { refType })
        }
        await scan(boundary, [boundary.bundleIds[1]], '2082-01-02T00:00:00Z')
        await scan(boundary, [boundary.bundleIds[0]], '2082-01-02T00:00:00Z', { type: 'OUT', undoOf: boundaryIn })
        await invalidate(boundary, [boundary.bundleIds[0]], '2082-01-02T00:00:00Z')
        await batch('2084-01-01T01:00:00Z', 1)
        await batch('2084-01-01T01:00:00Z', 1)
        mixedBatch = await batch('2086-02-12T01:00:00Z', 3)
        await DB_PRIMARY.QrBundle.update({ piecesCount: 7 }, { where: { id: mixedBatch.bundleIds[1] } })
        await DB_PRIMARY.QrBundle.update({ piecesCount: 11 }, { where: { id: mixedBatch.bundleIds[2] } })
        await DB_PRIMARY.QrBatch.update({ totalPieces: 23 }, { where: { id: mixedBatch.id } })
        await fixture.movement(mixedBatch, [mixedBatch.bundleIds[0]], { actorId: actor.id, createdAt: '2086-02-12T02:00:00Z' })
        await fixture.movement(mixedBatch, [mixedBatch.bundleIds[1]], { actorId: actor.id, piecesCount: 7, createdAt: '2086-02-12T03:00:00Z' })
        await fixture.movement(mixedBatch, [mixedBatch.bundleIds[1]], { actorId: actor.id, piecesCount: 7, createdAt: '2086-02-12T04:00:00Z' })
        await invalidate(mixedBatch, [mixedBatch.bundleIds[2]], '2086-02-12T05:00:00Z')
        midnightBatch = await fixture.batch(Array.from({ length: 5 }, () => 'QR_GENERATED' as const), {
            createdAt: '2090-10-01T16:59:59Z', bundleCreatedAt: '2090-10-01T17:00:00Z',
        })
    })

    it.each([
        { date: '2078-10-01', planned: 0, scanned: 0, remaining: 0, percentage: null },
        { date: '2078-10-02', planned: 4, scanned: 6, remaining: 0, percentage: 150 },
        { date: '2078-10-03', planned: 0, scanned: 0, remaining: 0, percentage: null },
        { date: '2078-10-04', planned: 0, scanned: 3, remaining: 0, percentage: null },
        { date: '2078-10-05', planned: 2, scanned: 0, remaining: 2, percentage: 0 },
        { date: '2078-10-06', planned: 1, scanned: 0, remaining: 1, percentage: 0 },
        { date: '2078-10-07', planned: 0, scanned: 0, remaining: 0, percentage: null },
        { date: '2078-10-08', planned: 0, scanned: 1, remaining: 0, percentage: null },
        { date: '2078-10-09', planned: 0, scanned: 0, remaining: 0, percentage: null },
    ])('captures $date without later events rewriting the day', async ({ date, planned, scanned, remaining, percentage }) => {
        expect(await summary(date)).toEqual({
            plannedBundles: planned, scannedInBundles: scanned, notScannedBundles: remaining, percentageScanned: percentage,
        })
    })

    it('recomputes whole-range distinct bundles with cutoff undo and invalidity, not daily sums', async () => {
        expect(await summary('2078-10-01', '2078-10-04')).toEqual({ plannedBundles: 4, scannedInBundles: 8, notScannedBundles: 0, percentageScanned: 200 })
        expect(await summary('2078-10-01', '2078-10-07')).toEqual({ plannedBundles: 7, scannedInBundles: 4, notScannedBundles: 3, percentageScanned: 57.14 })
        expect(await summary('2078-09-30', '2078-10-07')).toEqual({ plannedBundles: 11, scannedInBundles: 4, notScannedBundles: 7, percentageScanned: 36.36 })
    })

    it('uses the requested local-day boundary rather than the user country', async () => {
        expect((await summary('2080-01-01', undefined, 'Asia/Jakarta')).plannedBundles).toBe(1)
        expect((await summary('2080-01-01', undefined, 'Asia/Singapore')).plannedBundles).toBe(0)
    })

    it.each([
        { dateFrom: '2090-10-01', dateTo: '2090-10-01', planned: 5 },
        { dateFrom: '2090-10-02', dateTo: '2090-10-02', planned: 0 },
        { dateFrom: '2090-10-01', dateTo: '2090-10-02', planned: 5 },
    ])('uses batch creation for $dateFrom..$dateTo when bundle insertion crosses local midnight', async ({ dateFrom, dateTo, planned }) => {
        const query = { dateFrom, dateTo, timezone: 'Asia/Jakarta' }
        expect(await report.execute({ actor, query })).toEqual({
            plannedBundles: planned, scannedInBundles: 0, notScannedBundles: planned,
            percentageScanned: planned === 0 ? null : 0,
        })
        const result = await listReport.execute({ actor, query })
        expect(result).toMatchObject({ count: planned > 0 ? 1 : 0, pageNum: planned > 0 ? 1 : 0 })
        if (planned === 0) {
            expect(result.records).toEqual([])
        } else {
            expect(result.records).toHaveLength(1)
            expect(result.records[0]).toMatchObject({
                id: midnightBatch.id, createdAt: '2090-10-01T16:59:59.000Z',
                totalBundles: 5, totalPieces: 25, validBundles: 5, validPieces: 25,
                invalidBundles: 0, invalidPieces: 0,
                stockIn: { bundles: 0, pieces: 0, status: 'NOT_STARTED', statusLabel: 'Not Started' },
                lastStockInAt: null,
            })
        }
    })

    it.each(['2088-01-01', '2088-01-02'])('fails closed for creation/scan with undated invalidity on %s', async (date) => {
        await expect(summary(date)).rejects.toMatchObject({ num: 500 })
    })

    it('uses inclusive start/exclusive next midnight for scans, undo and invalidity', async () => {
        expect(await summary('2082-01-01')).toEqual({ plannedBundles: 2, scannedInBundles: 1, notScannedBundles: 1, percentageScanned: 50 })
        expect(await summary('2082-01-02')).toEqual({ plannedBundles: 0, scannedInBundles: 1, notScannedBundles: 0, percentageScanned: null })
        expect(await summary('2082-01-01', '2082-01-02')).toEqual({ plannedBundles: 1, scannedInBundles: 1, notScannedBundles: 0, percentageScanned: 100 })
    })

    it('selects each batch once by creation OR in-period normal IN and deduplicates PCS', async () => {
        const first = await list('2078-09-30')
        expect(first).toMatchObject({ count: 1, records: [{ id: olderBatch.id, validBundles: 5, stockIn: { bundles: 0, status: 'NOT_STARTED' }, lastStockInAt: null }] })
        const scanned = await list('2078-10-02')
        expect(scanned.count).toBe(2)
        expect(scanned.records.map((row) => row.id)).toEqual([currentBatch.id, olderBatch.id])
        expect(scanned.records.find((row) => row.id === olderBatch.id)).toMatchObject({
            validBundles: 5, invalidBundles: 0, validPieces: 25,
            stockIn: { bundles: 3, pieces: 15, status: 'PARTIAL' }, lastStockInAt: '2078-10-02T03:00:00.000Z',
        })
        expect(scanned.records.find((row) => row.id === currentBatch.id)).toMatchObject({ stockIn: { bundles: 3, pieces: 15 } })
        const completed = await list('2078-10-04')
        expect(completed).toMatchObject({ count: 1, records: [{ id: olderBatch.id,
            stockIn: { bundles: 5, pieces: 25, status: 'FULL' }, lastStockInAt: '2078-10-04T01:00:00.000Z' }] })
    })

    it('keeps candidate rows unchanged when an older batch moves from creation to qualifying scan selection', async () => {
        const withCreation = await list('2078-09-30', '2078-10-02')
        const withOlderScan = await list('2078-10-01', '2078-10-02')
        expect(withCreation.count).toBe(2)
        expect(withCreation.records.map((row) => row.id)).toEqual([currentBatch.id, olderBatch.id])
        expect(withOlderScan).toEqual(withCreation)
    })

    it('does not select a source batch for OUT-only, undo-only or invalidation-only days', async () => {
        for (const date of ['2078-10-01', '2078-10-03', '2078-10-07']) {
            expect(await list(date)).toMatchObject({ count: 0, records: [], pageNum: 0 })
        }
        expect(await list('2078-10-06')).toMatchObject({ count: 1, records: [{
            id: resultBatch.id, validBundles: 1, stockIn: { bundles: 0, pieces: 0, status: 'NOT_STARTED' }, lastStockInAt: null,
        }] })
    })

    it('keeps created empty/all-invalid batches and original totals after repacking at cutoff', async () => {
        expect(await list('2078-10-09')).toMatchObject({ count: 1, records: [{
            id: emptyBatch.id, validBundles: 0, invalidBundles: 0,
            stockIn: { bundles: 0, pieces: 0, status: 'NOT_STARTED' }, lastStockInAt: null,
        }] })
        const invalid = (await list('2078-10-08')).records.find((row) => row.id === invalidBatch.id)
        expect(invalid).toMatchObject({ totalBundles: 2, totalPieces: 10, validBundles: 0, validPieces: 0,
            invalidBundles: 2, invalidPieces: 10, stockIn: { bundles: 0, pieces: 0, status: 'NOT_APPLICABLE' }, lastStockInAt: null })
        const range = await list('2078-10-01', '2078-10-07')
        expect(range.count).toBe(4)
        expect(range.records.find((row) => row.id === olderBatch.id)).toMatchObject({
            totalBundles: 5, totalPieces: 25, validBundles: 4, validPieces: 20, invalidBundles: 1, invalidPieces: 5,
            stockIn: { bundles: 4, pieces: 20, status: 'FULL' }, lastStockInAt: '2078-10-04T01:00:00.000Z',
        })
        expect(range.records.find((row) => row.id === currentBatch.id)).toMatchObject({ stockIn: { bundles: 0, pieces: 0 }, lastStockInAt: null })
        expect((await list('2078-10-03', '2078-10-07')).records.find((row) => row.id === olderBatch.id)?.stockIn.bundles).toBe(4)
    })

    it('keeps pagination count independent, ties stable and beyond-last pages empty', async () => {
        const first = await list('2084-01-01', undefined, 1, 1)
        const second = await list('2084-01-01', undefined, 2, 1)
        expect(first).toMatchObject({ count: 2, pageNum: 2, pageSize: 1 })
        expect(second).toMatchObject({ count: 2, pageNum: 2, pageSize: 1 })
        expect(first.records[0].id > second.records[0].id).toBe(true)
        expect(await list('2084-01-01', undefined, 3, 1)).toMatchObject({ count: 2, records: [], pageNum: 2 })
    })

    it('retains current display metadata after product soft deletion without dropping counted rows', async () => {
        const item = await DB_PRIMARY.Item.findByPk(itemId)
        const productId = item!.ProductMasterId
        await DB_PRIMARY.ProductMaster.destroy({ where: { id: productId } })
        try {
            const result = await list('2078-10-02')
            expect(result.count).toBe(2)
            expect(result.records).toHaveLength(2)
            expect(result.records.every((row) => row.Item.ProductMaster.name === 'Stock Report panel')).toBe(true)
        } finally {
            await DB_PRIMARY.ProductMaster.restore({ where: { id: productId } })
        }
    })

    it.each(['2088-01-01', '2088-01-02'])('refuses unknown invalidity on the selected page for %s', async (date) => {
        await expect(list(date)).rejects.toMatchObject({ num: 500 })
    })

    it('preserves earlier cutoff rows at exact undo/invalidation midnight', async () => {
        expect((await list('2082-01-01')).records[0]).toMatchObject({
            validBundles: 2, invalidBundles: 0, stockIn: { bundles: 1, pieces: 5, status: 'PARTIAL' },
            lastStockInAt: '2082-01-01T00:00:00.000Z',
        })
        expect((await list('2082-01-02')).records[0]).toMatchObject({
            totalBundles: 2, validBundles: 1, invalidBundles: 1, stockIn: { bundles: 1, pieces: 5, status: 'FULL' },
            lastStockInAt: '2082-01-02T00:00:00.000Z',
        })
    })

    it('uses real role permissions: report-only can read both endpoints; Scan History Own cannot', async () => {
        const query = { dateFrom: '2078-10-02', dateTo: '2078-10-02', timezone: 'UTC' }
        expect((await report.execute({ actor: reportOnlyActor, query })).percentageScanned).toBe(150)
        expect((await listReport.execute({ actor: reportOnlyActor, query })).count).toBe(2)
        for (const useCase of [report, listReport]) {
            await expect(useCase.execute({ actor: scanOnlyActor, query: { ...query, permissions: [PERMISSION_CODE.INVENTORY.STOCK_REPORT.READ] } }))
                .rejects.toMatchObject({ num: 403 })
        }
    })

    it('sums distinct bundle PCS, not repeated scan quantities or bundle-count multiples', async () => {
        expect((await list('2086-02-12')).records[0]).toMatchObject({
            id: mixedBatch.id, totalBundles: 3, totalPieces: 23,
            validBundles: 2, validPieces: 12, invalidBundles: 1, invalidPieces: 11,
            stockIn: { bundles: 2, pieces: 12, status: 'FULL' }, lastStockInAt: '2086-02-12T04:00:00.000Z',
        })
    })
})
