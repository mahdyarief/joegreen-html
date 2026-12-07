import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { v7 as uuidv7 } from 'uuid'
import { getQrBatchUseCase } from '../../../../src/usecases/qrBatch'
import { createTestInternalAccount, ROLE_ID } from '../../../fixtures'
import { createInventoryReadFixture, type InventoryReadBatch } from '../../../fixtures/inventoryRead'

describe('GetQrBatch', () => {
    let fixture: Awaited<ReturnType<typeof createInventoryReadFixture>>
    let creator: { id: string }
    let batch: InventoryReadBatch

    beforeAll(async () => {
        creator = await createTestInternalAccount({ RoleId: ROLE_ID.ADMIN, fullName: 'QR Detail Creator' })
        fixture = await createInventoryReadFixture('QD', 'QR detail panel')
        batch = await fixture.batch(['QR_GENERATED'], { piecesCount: 10, CreatedByAccountId: creator.id })
    })
    afterAll(async () => { await fixture?.clear() })

    it('gets creator summary and both progress directions without changing original totals', async () => {
        expect(await getQrBatchUseCase.execute(batch.id)).toMatchObject({
            id: batch.id, CreatedByAccountId: creator.id,
            CreatedByAccount: { id: creator.id, fullName: 'QR Detail Creator' },
            totalBundles: 1, totalPieces: 10, validBundles: 1, invalidBundles: 0,
            stockIn: { bundles: 0, status: 'NOT_STARTED' }, stockOut: { bundles: 0, status: 'NOT_STARTED' },
        })
    })

    it('returns 404 for an unknown UUID', async () => {
        await expect(getQrBatchUseCase.execute(uuidv7())).rejects.toMatchObject({ num: 404 })
    })
})
