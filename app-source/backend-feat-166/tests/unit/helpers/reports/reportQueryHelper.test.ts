/**
 * ReportQueryHelper Unit Tests
 */
import { describe, it, expect, vi } from 'vitest'

// Mock config for APP_TZ
vi.mock('../../../../src/config/AllConfig', () => ({
    default: {
        env: {
            APP_TZ: 'Asia/Singapore',
        },
    },
}))

import {
    buildMonthlyBuckets,
    resolveDateRange,
    toNumber,
    round2,
    buildMetricSelect,
} from '../../../../src/usecases/reports/helpers/ReportQueryHelper'

describe('ReportQueryHelper', () => {
    describe('resolveDateRange', () => {
        it('should return UTC range for date-only in SG', () => {
            const { startUtc, endUtc, timezone } = resolveDateRange('2026-02-04', '2026-02-04')
            expect(timezone).toBe('Asia/Singapore')
            expect(startUtc).toBe('2026-02-03T16:00:00.000Z')
            expect(endUtc).toBe('2026-02-04T15:59:59.999Z')
        })
    })

    describe('toNumber', () => {
        it('should coerce numbers safely', () => {
            expect(toNumber('10')).toBe(10)
            expect(toNumber(null, 5)).toBe(5)
            expect(toNumber(undefined, 3)).toBe(3)
            expect(toNumber('abc', 2)).toBe(2)
        })
    })

    describe('round2', () => {
        it('should round to 2 decimals', () => {
            expect(round2(7.199999999)).toBe(7.2)
            expect(round2(7.234)).toBe(7.23)
        })
    })

    describe('buildMetricSelect', () => {
        it('should build pieces metric select with alias', () => {
            const sql = buildMetricSelect('pieces', 'totalPieces')
            expect(sql).toContain('SUM(oi.quantity)')
            expect(sql).toContain('AS totalPieces')
        })

        it('should build m2 metric select with alias', () => {
            const sql = buildMetricSelect('m2', 'totalM2')
            expect(sql).toContain('snapWidthMm')
            expect(sql).toContain('snapWidthMm / 1000')
            expect(sql).toContain('AS totalM2')
        })
    })

    describe('buildMonthlyBuckets', () => {
        it('should build inclusive month buckets within same month', () => {
            const buckets = buildMonthlyBuckets('2026-02-01', '2026-02-28')
            expect(buckets).toEqual([
                { year: 2026, month: 2, period: '2026-02' },
            ])
        })

        it('should build inclusive month buckets across months and year boundary', () => {
            const buckets = buildMonthlyBuckets('2025-12-15', '2026-02-02')
            expect(buckets).toEqual([
                { year: 2025, month: 12, period: '2025-12' },
                { year: 2026, month: 1, period: '2026-01' },
                { year: 2026, month: 2, period: '2026-02' },
            ])
        })
    })
})
