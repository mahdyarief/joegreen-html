import { describe, expect, it } from 'vitest'
import { ListQrBatchesQuerySchema } from '../../../../src/schemas/QrBatchSchema'

describe('Production Planning list request contract', () => {
    it('omits All and preserves defaults and existing filters', () => {
        expect(ListQrBatchesQuerySchema.parse({})).toEqual({ page: 1, pageSize: 10 })
        const ItemId = '0198f2c1-9300-7000-8000-000000000004'
        const ProjectId = '0198f2c1-9300-7000-8000-000000000005'
        expect(ListQrBatchesQuerySchema.parse({ search: 'BATCH', ItemId, ProjectId, page: '2', pageSize: '100' }))
            .toEqual({ search: 'BATCH', ItemId, ProjectId, page: 2, pageSize: 100 })
    })

    it.each(['NOT_STARTED', 'PARTIAL', 'FULL', 'NOT_APPLICABLE'])('accepts Stock In filter %s', (stockInStatus) => {
        expect(ListQrBatchesQuerySchema.parse({ stockInStatus }).stockInStatus).toBe(stockInStatus)
    })

    it.each([
        { stockInStatus: 'ALL' }, { stockInStatus: '' }, { stockInStatus: 'IN_STOCK' },
        { stockInStatus: 'partial' }, { stockInStatus: null }, { stockInStatus: ['FULL', 'PARTIAL'] },
        { page: 0 }, { page: 1.5 }, { page: Number.MAX_SAFE_INTEGER + 1 },
        { page: Number.MAX_SAFE_INTEGER, pageSize: 2 },
        { pageSize: 0 }, { pageSize: 1.5 }, { pageSize: 101 }, { ItemId: 'invalid' },
    ])('rejects malformed status/pagination/identity %j', (query) => {
        expect(ListQrBatchesQuerySchema.safeParse(query).success).toBe(false)
    })

})
