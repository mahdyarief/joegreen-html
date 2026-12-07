import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { backfillStockMovementCodesUseCase } from '../../../../src/usecases/stockMovement'
import { stockInUseCase } from '../../../../src/usecases/stockMovement/StockInUseCase'
import { ROLE_ID, STOCK_MOVEMENT } from '../../../../src/constants/AppConstants'
import { cleanTablesAndReseed } from '../../../setup'
import { createTestInternalAccount, createTestQrBatch } from '../../../fixtures'

let actor: { id: string; RoleId: string }
const call = (limit = 100) => backfillStockMovementCodesUseCase.execute({ data: { limit }, actor })

async function seedLegacyRows(count: number) {
    const batch = await createTestQrBatch({ bundles: [{ index: 1, qty: 5 }] })
    const { StockMovement } = DB_PRIMARY
    const rows = await StockMovement.bulkCreate(Array.from({ length: count }, (_, index) => ({
        ItemId: batch.ItemId,
        CreatedByAccountId: actor.id,
        movementCode: null,
        movementType: STOCK_MOVEMENT.TYPE.IN,
        qty: 5,
        qtyBefore: index * 5,
        qtyAfter: (index + 1) * 5,
        refType: STOCK_MOVEMENT.REF_TYPE.BATCH,
        refId: batch.id,
        refCode: batch.batchCode,
        createdAt: new Date(index % 2 === 0 ? '2026-09-30T16:00:00Z' : '2026-09-30T15:59:59Z'),
        updatedAt: new Date('2026-10-01T01:00:00Z'),
    })))
    return { batch, rows }
}

describe('Movement code backfill database invariants', () => {
    beforeAll(async () => {
        const account = await createTestInternalAccount({ RoleId: ROLE_ID.ADMIN })
        actor = { id: account.id, RoleId: ROLE_ID.ADMIN }
    })
    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_stock_movement_bundle', 'tb_stock_movement', 'tb_qr_bundle', 'tb_qr_batch',
            'tb_item', 'tb_product_master', 'tb_sequence'
        )
    })

    it('processes ID-ordered batches, preserves data/timestamps, and resumes until empty', async () => {
        await seedLegacyRows(3)
        const before = (await DB_PRIMARY.StockMovement.findAll({ order: [['id', 'ASC']] }))
            .map((row) => row.get({ plain: true }))
        expect(await call(2)).toEqual({ processedCount: 2 })
        const first = await DB_PRIMARY.StockMovement.findAll({ order: [['id', 'ASC']] })
        expect(first[0].movementCode).toMatch(/^MOV-2610-/)
        expect(first[1].movementCode).toMatch(/^MOV-2609-/)
        expect(first[2].movementCode).toBeNull()
        expect(await call(2)).toEqual({ processedCount: 1 })
        expect(await call(2)).toEqual({ processedCount: 0 })
        const after = await DB_PRIMARY.StockMovement.findAll({ order: [['id', 'ASC']] })
        for (let index = 0; index < after.length; index++) {
            const { movementCode: ignoredBefore, ...original } = before[index]
            const { movementCode, ...unchanged } = after[index].get({ plain: true })
            expect(unchanged).toEqual(original)
            expect(movementCode).toMatch(/^MOV-\d{4}-\d{5,}$/)
        }
        expect(new Set(after.map((row) => row.movementCode)).size).toBe(3)
    })

    it('rolls back sequence allocation when the bulk update fails', async () => {
        await seedLegacyRows(2)
        const original = DB_PRIMARY.sequelize.query.bind(DB_PRIMARY.sequelize)
        const spy = vi.spyOn(DB_PRIMARY.sequelize, 'query').mockImplementation((async (sql: any, options: any) => {
            if (typeof sql === 'string' && sql.startsWith('UPDATE tb_stock_movement SET movementCode')) {
                throw new Error('injected backfill update failure')
            }
            return original(sql, options)
        }) as any)
        try {
            await expect(call()).rejects.toThrow('injected backfill update failure')
        } finally {
            spy.mockRestore()
        }
        const rows = await DB_PRIMARY.StockMovement.findAll()
        expect(rows.every((row) => row.movementCode === null)).toBe(true)
        expect(await call()).toEqual({ processedCount: 2 })
        const after = await DB_PRIMARY.StockMovement.findAll({ order: [['id', 'ASC']] })
        expect(after[0].movementCode).toBe('MOV-2610-00001')
        expect(after[1].movementCode).toBe('MOV-2609-00001')
    })

    it('keeps codes unique across simultaneous backfill requests and a live writer', async () => {
        const { batch } = await seedLegacyRows(4)
        const bundles = await DB_PRIMARY.QrBundle.findAll({ where: { QrBatchId: batch.id } })
        const results = await Promise.allSettled([
            call(2), call(2),
            stockInUseCase.execute({ data: { bundleIds: bundles.map((bundle) => bundle.id) }, CreatedByAccountId: actor.id }),
        ])
        for (const result of results.slice(0, 2)) {
            if (result.status === 'rejected') expect(result.reason).toMatchObject({ num: 500 })
        }
        expect(results[2].status).toBe('fulfilled')
        if (results[2].status === 'fulfilled') expect((results[2].value as any).successCount).toBe(1)
        for (let request = 0; request < 5; request++) {
            if ((await call(2)).processedCount === 0) break
        }
        const rows = await DB_PRIMARY.StockMovement.findAll()
        expect(rows).toHaveLength(5)
        expect(rows.every((row) => row.movementCode !== null)).toBe(true)
        expect(new Set(rows.map((row) => row.movementCode)).size).toBe(5)
    })
})
