/**
 * OrderVolumeTrendQueryHelper Unit Tests
 */
import { describe, it, expect } from 'vitest'
import { buildPeriodBuckets } from '../../../../src/usecases/reports/orderVolumeTrend/OrderVolumeTrendQueryHelper'

describe('OrderVolumeTrendQueryHelper', () => {
    describe('buildPeriodBuckets', () => {
        it('should build daily buckets inclusively', () => {
            expect(buildPeriodBuckets('daily', '2026-01-10', '2026-01-12')).toEqual([
                '2026-01-10',
                '2026-01-11',
                '2026-01-12',
            ])
        })

        it('should build weekly buckets from Monday start inclusively', () => {
            expect(buildPeriodBuckets('weekly', '2026-01-01', '2026-01-31')).toEqual([
                '2025-12-29',
                '2026-01-05',
                '2026-01-12',
                '2026-01-19',
                '2026-01-26',
            ])
        })

        it('should build monthly buckets inclusively', () => {
            expect(buildPeriodBuckets('monthly', '2026-01-15', '2026-03-01')).toEqual([
                '2026-01',
                '2026-02',
                '2026-03',
            ])
        })
    })
})
