import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { v7 as uuidv7 } from 'uuid'
import { listQrBatchesUseCase } from '../../../../src/usecases/qrBatch'
import { createTestInternalAccount, ROLE_ID } from '../../../fixtures'
import { createInventoryReadFixture, type InventoryReadBatch } from '../../../fixtures/inventoryRead'

describe('ListQrBatches', () => {
    let alpha: Awaited<ReturnType<typeof createInventoryReadFixture>>
    let beta: Awaited<ReturnType<typeof createInventoryReadFixture>>
    let creator: { id: string }
    let batch: InventoryReadBatch
    const alphaName = `Alpha Panel ${uuidv7()}`

    beforeAll(async () => {
        creator = await createTestInternalAccount({ RoleId: ROLE_ID.ADMIN, fullName: 'QR List Creator' })
        alpha = await createInventoryReadFixture('QL', alphaName)
        beta = await createInventoryReadFixture('QB', `Beta Panel ${uuidv7()}`)
        batch = await alpha.batch(['QR_GENERATED'], { piecesCount: 10, CreatedByAccountId: creator.id })
        await beta.batch(['QR_GENERATED'], { piecesCount: 10 })
    })
    afterAll(async () => {
        await alpha?.clear()
        await beta?.clear()
    })

    it('lists batches with creator, item/product and required progress', async () => {
        const result = await listQrBatchesUseCase.execute({ ItemId: alpha.itemId })
        expect(result.count).toBe(1)
        expect(result.records).toHaveLength(1)
        expect(result.records[0]).toMatchObject({
            id: batch.id, CreatedByAccountId: creator.id,
            CreatedByAccount: { id: creator.id, fullName: 'QR List Creator' },
            validBundles: 1, invalidBundles: 0,
            stockIn: { bundles: 0, status: 'NOT_STARTED' },
            Item: { id: alpha.itemId, ProductMaster: { name: alphaName } },
        })
    })

    it('searches by batch code, item code and product name without unrelated fixture setup', async () => {
        const item = await DB_PRIMARY.Item.findByPk(alpha.itemId)
        for (const search of [batch.batchCode, item!.itemCode, alphaName]) {
            const result = await listQrBatchesUseCase.execute({ search })
            expect(result.count).toBe(1)
            expect(result.records[0].id).toBe(batch.id)
        }
    })
})
