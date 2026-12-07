/**
 * CustomerActivityQueryHelper Unit Tests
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

import { REPORT } from '../../../../src/constants/AppConstants'
import {
    buildBaseWhereClause,
    computeAtRiskStatus,
} from '../../../../src/usecases/reports/customerActivity/CustomerActivityQueryHelper'

describe('CustomerActivityQueryHelper', () => {
    describe('buildBaseWhereClause', () => {
        it('should build base clause with required filters', () => {
            const { whereClause, replacements } = buildBaseWhereClause({
                startUtc: '2026-01-01T00:00:00.000Z',
                endUtc: '2026-01-31T23:59:59.999Z',
            })
            expect(whereClause).toBe('o.createdAt BETWEEN :startUtc AND :endUtc AND c.deletedAt IS NULL AND p.deletedAt IS NULL')
            expect(replacements.startUtc).toBe('2026-01-01T00:00:00.000Z')
            expect(replacements.endUtc).toBe('2026-01-31T23:59:59.999Z')
        })

        it('should include optional filters when provided', () => {
            const { whereClause, replacements } = buildBaseWhereClause({
                startUtc: '2026-01-01T00:00:00.000Z',
                endUtc: '2026-01-31T23:59:59.999Z',
                status: 'order_confirmed',
                ProductMasterId: 'product-1',
                CustomerId: 'customer-1',
            })

            expect(whereClause).toContain('o.status = :status')
            expect(whereClause).toContain('oi.ProductMasterId = :ProductMasterId')
            expect(whereClause).toContain('c.deletedAt IS NULL')
            expect(whereClause).toContain('p.deletedAt IS NULL')
            expect(whereClause).toContain('p.CustomerId = :CustomerId')
            expect(replacements.status).toBe('order_confirmed')
            expect(replacements.ProductMasterId).toBe('product-1')
            expect(replacements.CustomerId).toBe('customer-1')
        })
    })

    describe('computeAtRiskStatus', () => {
        it('should return AT_RISK when lastOrderDate is null', () => {
            const status = computeAtRiskStatus(null, '2026-02-10', 30)
            expect(status).toBe(REPORT.CUSTOMER_ACTIVITY.STATUS.AT_RISK)
        })

        it('should return ACTIVE when lastOrderDate is within threshold', () => {
            const status = computeAtRiskStatus(new Date('2026-02-09T00:00:00.000Z'), '2026-02-10', 30)
            expect(status).toBe(REPORT.CUSTOMER_ACTIVITY.STATUS.ACTIVE)
        })

        it('should return AT_RISK when lastOrderDate is older than threshold', () => {
            const status = computeAtRiskStatus(new Date('2026-01-01T00:00:00.000Z'), '2026-02-10', 30)
            expect(status).toBe(REPORT.CUSTOMER_ACTIVITY.STATUS.AT_RISK)
        })
    })
})
