import { describe, expect, it, vi } from 'vitest'

import {
    assertBcBsoStatusOrderable,
    OrderBsoStatusCheckError,
} from '../../../../src/usecases/order/helpers/OrderBsoStatusCheckHelper'

describe('OrderBsoStatusCheckHelper', () => {
    const buildBcApiClient = (value: unknown[]) => ({
        get: vi.fn().mockResolvedValue({ value }),
    })

    it('allows BC BSO status In Progress', async () => {
        const bcApiClient = buildBcApiClient([
            { no: 'BSO-JGMPL18-00084', bsoStatus: 'In Progress' },
        ])

        await expect(
            assertBcBsoStatusOrderable({
                blanketOrderNo: ' bso-jgmpl18-00084 ',
                bcApiClient: bcApiClient as never,
            })
        ).resolves.toBeUndefined()

        expect(bcApiClient.get).toHaveBeenCalledWith('/actJGPBSOs', {
            params: {
                $top: 2,
                $select: 'no,bsoStatus',
                $filter: "no eq 'BSO-JGMPL18-00084'",
            },
        })
    })

    it('blocks BC BSO status Completed', async () => {
        const bcApiClient = buildBcApiClient([
            { no: 'BSO-JGMPL18-00084', bsoStatus: 'Completed' },
        ])

        await expect(
            assertBcBsoStatusOrderable({
                blanketOrderNo: 'BSO-JGMPL18-00084',
                bcApiClient: bcApiClient as never,
            })
        ).rejects.toMatchObject({
            num: 400,
            code: 'PROJECT_BSO_COMPLETED',
            details: {
                source: 'BC',
                blanketOrderNo: 'BSO-JGMPL18-00084',
                bsoStatus: 'COMPLETED',
            },
        })
    })

    it('blocks unsupported BC BSO status', async () => {
        const bcApiClient = buildBcApiClient([
            { no: 'BSO-JGMPL18-00084', bsoStatus: 'Archived' },
        ])

        await expect(
            assertBcBsoStatusOrderable({
                blanketOrderNo: 'BSO-JGMPL18-00084',
                bcApiClient: bcApiClient as never,
            })
        ).rejects.toMatchObject({
            num: 400,
            code: 'PROJECT_BSO_NOT_ORDERABLE',
            details: {
                source: 'BC',
                blanketOrderNo: 'BSO-JGMPL18-00084',
                bsoStatus: 'Archived',
            },
        })
    })

    it('throws retryable check error when BC header cannot be verified exactly', async () => {
        const bcApiClient = buildBcApiClient([])

        await expect(
            assertBcBsoStatusOrderable({
                blanketOrderNo: 'BSO-JGMPL18-00084',
                bcApiClient: bcApiClient as never,
            })
        ).rejects.toBeInstanceOf(OrderBsoStatusCheckError)
    })
})
