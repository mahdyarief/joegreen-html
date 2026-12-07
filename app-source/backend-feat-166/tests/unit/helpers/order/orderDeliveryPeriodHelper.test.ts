import { describe, expect, it } from 'vitest'
import { ORDER } from '../../../../src/constants/AppConstants'
import {
    getOrderDeliveryEndDate,
    matchesOrderDeliveryPeriod,
} from '../../../../src/helpers/OrderDeliveryPeriodHelper'

describe('Order delivery period calendar', () => {
    it.each([
        { period: ORDER.DELIVERY_PERIOD.DAY, start: '2026-10-15', end: '2026-10-15' },
        { period: ORDER.DELIVERY_PERIOD.WEEK, start: '2026-10-15', end: '2026-10-21' },
        { period: ORDER.DELIVERY_PERIOD.WEEK, start: '2026-12-29', end: '2027-01-04' },
        { period: ORDER.DELIVERY_PERIOD.MONTH, start: '2026-10-15', end: '2026-11-15' },
        { period: ORDER.DELIVERY_PERIOD.MONTH, start: '2027-01-31', end: '2027-02-28' },
        { period: ORDER.DELIVERY_PERIOD.MONTH, start: '2028-01-31', end: '2028-02-29' },
        { period: ORDER.DELIVERY_PERIOD.MONTH, start: '2028-02-29', end: '2028-03-29' },
        { period: ORDER.DELIVERY_PERIOD.MONTH, start: '2026-03-31', end: '2026-04-30' },
        { period: ORDER.DELIVERY_PERIOD.MONTH, start: '2026-12-31', end: '2027-01-31' },
    ])('$period: $start -> $end', ({ period, start, end }) => {
        expect(getOrderDeliveryEndDate(start, period)).toBe(end)
        expect(matchesOrderDeliveryPeriod(start, end, period)).toBe(true)
    })

    it.each([
        { period: ORDER.DELIVERY_PERIOD.DAY, end: '2026-10-16' },
        { period: ORDER.DELIVERY_PERIOD.WEEK, end: '2026-10-22' },
        { period: ORDER.DELIVERY_PERIOD.MONTH, end: '2026-11-14' },
    ])('requires an exact $period match, not just a maximum range', ({ period, end }) => {
        expect(matchesOrderDeliveryPeriod('2026-10-15', end, period)).toBe(false)
    })
})
