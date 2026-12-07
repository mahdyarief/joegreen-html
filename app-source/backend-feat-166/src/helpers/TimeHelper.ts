/**
 * TimeHelper - Centralized time utilities for business rules
 *
 * Rules:
 * - Business time zone is APP_TZ (default: Asia/Singapore)
 * - Date-only values are handled explicitly (YYYY-MM-DD)
 * - Datetime values are stored in UTC
 */
import { format } from 'date-fns'
import { TZDate, tz } from '@date-fns/tz'
import config from '../config/AllConfig'

/**
 * Resolve business timezone from configuration.
 *
 * @returns IANA timezone string (default: Asia/Singapore)
 */
const getBusinessTz = () => config.env.APP_TZ || 'Asia/Singapore'

/**
 * Zero-pad a number to 2 digits.
 *
 * @param value - number to pad
 * @returns two-digit string
 */
const pad2 = (value: number) => String(value).padStart(2, '0')

/**
 * Format a Date-like value to YYYY-MM-DD in its current timezone context.
 *
 * @param date - Date or TZDate
 * @returns date-only string in YYYY-MM-DD
 */
const formatDateOnly = (date: Date) => {
    const year = date.getFullYear()
    const month = pad2(date.getMonth() + 1)
    const day = pad2(date.getDate())
    return `${year}-${month}-${day}`
}

/**
 * Parse YYYY-MM-DD into numeric parts.
 *
 * @param dateOnly - date-only string (YYYY-MM-DD)
 * @returns year, month, day numbers
 * @throws Error for invalid format or values
 */
const parseDateOnlyParts = (dateOnly: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) {
        throw new Error(`Invalid date-only format: ${dateOnly}`)
    }
    const [year, month, day] = dateOnly.split('-').map((part) => Number(part))
    if (!year || !month || !day) {
        throw new Error(`Invalid date-only value: ${dateOnly}`)
    }
    return { year, month, day }
}

/**
 * Current datetime in business timezone.
 *
 * @returns TZDate in business timezone
 */
export const nowSg = (): TZDate => TZDate.tz(getBusinessTz())

/**
 * Today's date-only string in business timezone.
 *
 * @returns date-only string (YYYY-MM-DD) in business timezone
 */
export const todaySgDateOnly = (): string => formatDateOnly(nowSg())


/**
 * Parse date-only into TZDate in the given timezone.
 *
 * @param dateOnly - date-only string (YYYY-MM-DD)
 * @param timeZone - IANA timezone (default: business timezone)
 * @returns TZDate at 00:00:00.000 in given timezone
 */
export const parseDateOnlyInTz = (dateOnly: string, timeZone = getBusinessTz()): TZDate => {
    const { year, month, day } = parseDateOnlyParts(dateOnly)
    return new TZDate(year, month - 1, day, timeZone)
}

/**
 * Start of day (00:00:00.000) in given timezone for date-only.
 *
 * @param dateOnly - date-only string (YYYY-MM-DD)
 * @param timeZone - IANA timezone (default: business timezone)
 * @returns TZDate representing start of day in given timezone
 */
export const startOfDayInTz = (dateOnly: string, timeZone = getBusinessTz()): TZDate => {
    return parseDateOnlyInTz(dateOnly, timeZone)
}

/**
 * End of day (23:59:59.999) in given timezone for date-only.
 *
 * @param dateOnly - date-only string (YYYY-MM-DD)
 * @param timeZone - IANA timezone (default: business timezone)
 * @returns TZDate representing end of day in given timezone
 */
export const endOfDayInTz = (dateOnly: string, timeZone = getBusinessTz()): TZDate => {
    const date = parseDateOnlyInTz(dateOnly, timeZone)
    date.setHours(23, 59, 59, 999)
    return date
}

/**
 * Convert a Date-like value to UTC ISO string.
 *
 * @param date - Date or TZDate
 * @returns UTC ISO string
 */
export const toUtcIso = (date: Date): string => new Date(date.getTime()).toISOString()

/** UTC text for MySQL DATETIME raw SQL replacements, independent of host timezone.
 * Keep Date objects for ORM writes; raw replacements do not inherit connection timezone.
 */
export const toUtcSql = (date: Date): string => toUtcIso(date).replace('T', ' ').replace('Z', '')

/**
 * Convert date-only into UTC ISO range (start/end).
 *
 * @param dateOnly - date-only string (YYYY-MM-DD)
 * @param timeZone - IANA timezone (default: business timezone)
 * @returns object with startUtc and endUtc ISO strings
 */
export const toUtcRangeFromDateOnly = (
    dateOnly: string,
    timeZone = getBusinessTz()
): { startUtc: string; endUtc: string } => {
    const start = startOfDayInTz(dateOnly, timeZone)
    const end = endOfDayInTz(dateOnly, timeZone)
    return {
        startUtc: toUtcIso(start),
        endUtc: toUtcIso(end),
    }
}

/**
 * Convert a Date-like value into business date-only string.
 *
 * @param date - Date or TZDate
 * @returns date-only string (YYYY-MM-DD) in business timezone
 */
export const toSgDateOnly = (date: Date): string => {
    const tzDate = new TZDate(date.getTime(), getBusinessTz())
    return formatDateOnly(tzDate)
}

/**
 * Format business date for display in en-SG.
 *
 * Accepts:
 * - date-only string (YYYY-MM-DD) assumed in business timezone
 * - Date (UTC datetime) converted to business timezone
 *
 * Examples:
 * formatBusinessDateEnSg('2026-02-01') -> '01 Feb 2026'
 * formatBusinessDateEnSg(new Date('2026-02-01T12:00:00Z')) -> '01 Feb 2026'
 */
export const formatBusinessDateEnSg = (value: string | Date): string => {
    const timeZone = getBusinessTz()
    const date =
        typeof value === 'string'
            ? parseDateOnlyInTz(value, timeZone)
            : new TZDate(value.getTime(), timeZone)
    return format(date, 'dd MMM yyyy', { in: tz(timeZone) })
}

/**
 * Expose business timezone resolver.
 */
export const BUSINESS_TZ = getBusinessTz
