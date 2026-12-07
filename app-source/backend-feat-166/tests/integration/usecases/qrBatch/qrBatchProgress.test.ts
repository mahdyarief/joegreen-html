import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { v7 as uuidv7 } from 'uuid'
import { getQrBatchUseCase, listQrBatchesUseCase } from '../../../../src/usecases/qrBatch'
import type { QrBundleStatusType, StockMovementRefType, StockMovementType } from '../../../../src/constants/AppConstants'
import { createInventoryReadFixture } from '../../../fixtures/inventoryRead'

let itemId: string
let fixture: Awaited<ReturnType<typeof createInventoryReadFixture>>
type Batch = { id: string; batchCode: string; ItemId: string }

/** Read-only ledger fixtures isolate milestones from writer/BC side effects. */
async function createBatch(statuses: QrBundleStatusType[]) {
    return fixture.batch(statuses, { createdAt: '2096-01-01T00:00:00Z' })
}

async function movement(batch: Batch, ids: string[], options: {
    type?: StockMovementType; refType?: StockMovementRefType; undoOf?: number; refId?: string
} = {}) {
    return fixture.movement(batch, ids, { ...options, createdAt: '2096-01-02T00:00:00Z' })
}

describe('Production Planning progress real SQL', () => {
    beforeAll(async () => {
        fixture = await createInventoryReadFixture('PL', 'Production Planning panel')
        itemId = fixture.itemId
    })
    afterEach(async () => { await fixture?.clear() })

    it('counts unique normal milestones across OUT/re-IN and rolls back only undone scans', async () => {
        const batch = await createBatch(['IN_STOCK', 'QR_GENERATED'])
        const [first, second] = batch.bundleIds
        const firstIn = await movement(batch, [first])
        await movement(batch, [first], { type: 'OUT' })
        const repeatIn = await movement(batch, [first])
        let detail = await getQrBatchUseCase.execute(batch.id)
        expect(detail).toMatchObject({
            validBundles: 2, invalidBundles: 0,
            stockIn: { bundles: 1, status: 'PARTIAL' }, stockOut: { bundles: 1, status: 'PARTIAL' },
        })
        await movement(batch, [first], { type: 'OUT', undoOf: Number(repeatIn.id) })
        expect((await getQrBatchUseCase.execute(batch.id)).stockIn.bundles).toBe(1)
        await movement(batch, [first], { type: 'OUT', undoOf: Number(firstIn.id) })
        detail = await getQrBatchUseCase.execute(batch.id)
        expect(detail.stockIn).toMatchObject({ bundles: 0, status: 'NOT_STARTED' })
        expect(detail.stockOut.bundles).toBe(1)
        const secondIn = await movement(batch, [second])
        const secondOut = await movement(batch, [second], { type: 'OUT' })
        await movement(batch, [second], { type: 'IN', undoOf: Number(secondOut.id) })
        detail = await getQrBatchUseCase.execute(batch.id)
        expect(detail.stockIn.bundles).toBe(1)
        expect(detail.stockOut.bundles).toBe(1)
        await movement(batch, [second], { type: 'OUT', undoOf: Number(secondIn.id) })
        expect((await getQrBatchUseCase.execute(batch.id)).stockIn.bundles).toBe(0)
    })

    it('excludes adjustment, legacy references, mismatched batches and invalid bundles', async () => {
        const batch = await createBatch(['QR_GENERATED', 'INVALID'])
        const [valid, invalid] = batch.bundleIds
        for (const refType of ['REPACKING', 'ORDER_ITEM', 'MANUAL'] as const) {
            await movement(batch, [valid], { refType })
        }
        await movement(batch, [valid], { refId: uuidv7() })
        await movement(batch, [invalid])
        expect(await getQrBatchUseCase.execute(batch.id)).toMatchObject({
            totalBundles: 2, totalPieces: 10, validBundles: 1, invalidBundles: 1,
            stockIn: { bundles: 0, status: 'NOT_STARTED' }, stockOut: { bundles: 0, status: 'NOT_STARTED' },
        })
        await movement(batch, [valid])
        expect((await getQrBatchUseCase.execute(batch.id)).stockIn).toMatchObject({ bundles: 1, status: 'FULL' })
    })

    it('filters all statuses before count/page and preserves empty/all-invalid semantics', async () => {
        const empty = await createBatch([])
        const untouched = await createBatch(['QR_GENERATED'])
        const partial = await createBatch(['STOCK_OUT', 'QR_GENERATED'])
        await movement(partial, [partial.bundleIds[0]])
        const full = await createBatch(['STOCK_OUT', 'INVALID'])
        await movement(full, full.bundleIds)
        const invalid = await createBatch(['INVALID'])
        const groups = {
            NOT_STARTED: [empty.id, untouched.id], PARTIAL: [partial.id],
            FULL: [full.id], NOT_APPLICABLE: [invalid.id],
        }
        for (const [stockInStatus, ids] of Object.entries(groups)) {
            const list = await listQrBatchesUseCase.execute({ ItemId: itemId, stockInStatus, pageSize: 1 })
            expect(list.count).toBe(ids.length)
            expect(list.pageNum).toBe(ids.length)
            expect(list.records).toHaveLength(1)
            expect(ids).toContain(list.records[0].id)
            expect(list.records[0].stockIn.status).toBe(stockInStatus)
            const detail = await getQrBatchUseCase.execute(list.records[0].id)
            expect(list.records[0].stockIn).toEqual(detail.stockIn)
            const beyond = await listQrBatchesUseCase.execute({ ItemId: itemId, stockInStatus, page: ids.length + 1, pageSize: 1 })
            expect(beyond).toMatchObject({ count: ids.length, records: [], pageNum: ids.length })
        }
        const list = await listQrBatchesUseCase.execute({ ItemId: itemId })
        expect(list.count).toBe(5)
        const sorted = list.records.map((row) => row.id).sort().reverse()
        expect(list.records.map((row) => row.id)).toEqual(sorted)
        expect(await listQrBatchesUseCase.execute({ ItemId: itemId, search: full.batchCode, stockInStatus: 'FULL' }))
            .toMatchObject({ count: 1, records: [{ id: full.id }] })
        expect(await getQrBatchUseCase.execute(empty.id)).toMatchObject({ validBundles: 0, invalidBundles: 0, stockIn: { status: 'NOT_STARTED' } })
        expect(await getQrBatchUseCase.execute(invalid.id)).toMatchObject({ validBundles: 0, invalidBundles: 1, stockIn: { status: 'NOT_APPLICABLE' } })
    })

    it('keeps original totals after invalidation and leaves a fresh result batch Not Started', async () => {
        const source = await createBatch(['IN_STOCK', 'IN_STOCK', 'IN_STOCK', 'IN_STOCK', 'IN_STOCK'])
        await movement(source, source.bundleIds)
        expect((await getQrBatchUseCase.execute(source.id)).stockIn).toMatchObject({ bundles: 5, status: 'FULL' })
        await DB_PRIMARY.QrBundle.update({ status: 'INVALID' }, { where: { id: source.bundleIds[0] } })
        const result = await createBatch(['IN_STOCK'])
        await movement(result, result.bundleIds, { refType: 'REPACKING' })
        expect(await getQrBatchUseCase.execute(source.id)).toMatchObject({
            totalBundles: 5, totalPieces: 25, validBundles: 4, invalidBundles: 1,
            stockIn: { bundles: 4, status: 'FULL' },
        })
        expect(await getQrBatchUseCase.execute(result.id)).toMatchObject({
            validBundles: 1, invalidBundles: 0, stockIn: { bundles: 0, status: 'NOT_STARTED' },
        })
    })
})
