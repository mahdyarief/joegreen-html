import { addDays, addMonths } from 'date-fns'
import { ORDER, OrderDeliveryPeriodType } from '../constants/AppConstants'
import { parseDateOnlyInTz, toSgDateOnly } from './TimeHelper'

/** Accepts schema-validated date-only input; MONTH clamps to the target month end without subtracting a day. */
export function getOrderDeliveryEndDate(
    startDate: string,
    period: OrderDeliveryPeriodType
): string {
    const start = parseDateOnlyInTz(startDate)

    switch (period) {
        case ORDER.DELIVERY_PERIOD.DAY:
            return startDate
        case ORDER.DELIVERY_PERIOD.WEEK:
            return toSgDateOnly(addDays(start, 6))
        case ORDER.DELIVERY_PERIOD.MONTH:
            return toSgDateOnly(addMonths(start, 1))
    }
}

/** Exact match shared by create validation and edit-time metadata reconciliation. */
export function matchesOrderDeliveryPeriod(
    startDate: string,
    endDate: string,
    period: OrderDeliveryPeriodType
): boolean {
    return endDate === getOrderDeliveryEndDate(startDate, period)
}
