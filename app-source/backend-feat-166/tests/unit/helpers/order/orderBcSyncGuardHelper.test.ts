import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { assertBcStagingRelevantUpdateAllowed } from '../../../../src/usecases/order/helpers/OrderBcSyncGuardHelper'

const query = vi.fn()
beforeEach(() => {
    query.mockReset()
    vi.stubGlobal('DB_PRIMARY', { sequelize: { query } })
})
afterEach(() => vi.unstubAllGlobals())

describe('SO staging history edit guard', () => {
    it('does not query BC history for unrelated local header edits', async () => {
        await assertBcStagingRelevantUpdateAllowed({ orderId: 123, hasStagingRelevantChange: false })
        expect(query).not.toHaveBeenCalled()
    })

    it('allows relevant changes when no historical outbox exists', async () => {
        query.mockResolvedValue([])
        await assertBcStagingRelevantUpdateAllowed({ orderId: 123, hasStagingRelevantChange: true })
        expect(query.mock.calls[0][0]).toContain('AND sourceId = :sourceId')
        expect(query.mock.calls[0][1].replacements.sourceId).toBe('123')
    })

    it.each(['FAILED', 'SUCCESS', 'CANCELLED'])('blocks relevant edits for historical %s regardless of status', async (status) => {
        query.mockResolvedValue([{ id: 1, status }])
        await expect(assertBcStagingRelevantUpdateAllowed({ orderId: 123, hasStagingRelevantChange: true })).rejects.toMatchObject({ num: 400 })
    })
})
