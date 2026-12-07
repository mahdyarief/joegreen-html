/** Verify bounded query inputs and numeric results without executing SQL; integration tests cover latest-attempt semantics. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listProcessingBcSoStagingOrderIds } from '../../../../src/usecases/order/helpers/OrderBcSoStagingProcessingGuardHelper'

const query = vi.fn()
beforeEach(() => {
    query.mockReset()
    vi.stubGlobal('DB_PRIMARY', { sequelize: { query } })
})
afterEach(() => vi.unstubAllGlobals())

describe('SO staging processing lookup', () => {
    it.each([
        { label: 'empty input', orderIds: [] },
        { label: 'invalid IDs', orderIds: [0, -1, 'invalid', 1.5, Number.MAX_SAFE_INTEGER + 1] },
    ])(
        'skips DB access for $label', async ({ orderIds }) => {
            const result = await listProcessingBcSoStagingOrderIds({ orderIds })
            expect(result).toEqual(new Set())
            expect(query).not.toHaveBeenCalled()
        }
    )

    it('uses one indexed string-ID lookup for a normalized deduplicated batch', async () => {
        query.mockResolvedValue([{ orderId: '123', status: 'PROCESSING' }])
        const result = await listProcessingBcSoStagingOrderIds({ orderIds: [123, '123', '00456', 0, 'invalid'] })

        expect(query).toHaveBeenCalledTimes(1)
        const [sql, options] = query.mock.calls[0]
        expect(options.replacements.sourceIds).toEqual(['123', '456'])
        expect(sql).toContain('AND sourceId IN (:sourceIds)')
        expect(sql).not.toContain('CAST(sourceId AS UNSIGNED)')
        expect(options.replacements.processingStatuses).toEqual(['PENDING', 'PROCESSING', 'RETRY_SCHEDULED'])
        expect(result).toEqual(new Set([123]))
    })
})
