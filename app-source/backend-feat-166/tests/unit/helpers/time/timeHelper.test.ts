/**
 * TimeHelper Unit Tests
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock config for APP_TZ
vi.mock('../../../../src/config/AllConfig', () => ({
    default: {
        env: {
            APP_TZ: 'Asia/Singapore',
        },
    },
}))

import {
    nowSg,
    todaySgDateOnly,
    parseDateOnlyInTz,
    startOfDayInTz,
    endOfDayInTz,
    toUtcIso,
    toUtcSql,
    toUtcRangeFromDateOnly,
    toSgDateOnly,
    formatBusinessDateEnSg,
    BUSINESS_TZ,
} from '../../../../src/helpers/TimeHelper'

const setFixedSystemTime = (isoUtc: string) => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(isoUtc))
}

describe('TimeHelper', () => {
    describe('toUtcSql raw DATETIME replacement', () => {
        it.each(['UTC', 'Asia/Jakarta', 'Asia/Singapore', 'America/New_York'])(
            'retains the same UTC instant when host timezone is %s', (timezone) => {
                const previous = process.env.TZ
                try {
                    process.env.TZ = timezone
                    const instant = new Date('2026-11-26T14:53:05.923+07:00')
                    expect(toUtcSql(instant)).toBe('2026-11-26 07:53:05.923')
                    expect(instant.toISOString()).toBe('2026-11-26T07:53:05.923Z')
                } finally {
                    if (previous === undefined) delete process.env.TZ
                    else process.env.TZ = previous
                }
            },
        )
        it('converts business midnight to prior UTC date without changing business rules', () => {
            expect(toUtcSql(parseDateOnlyInTz('2026-11-26'))).toBe('2026-11-25 16:00:00.000')
        })
        it('rejects invalid instants instead of binding an invalid timestamp', () => {
            expect(() => toUtcSql(new Date(NaN))).toThrow()
        })
    })
    beforeEach(() => {
        vi.useRealTimers()
    })

    describe('nowSg / todaySgDateOnly', () => {
        it('should return SG date-only based on system time', () => {
            // 2026-02-03T16:30:00Z -> 2026-02-04 00:30:00 SG
            setFixedSystemTime('2026-02-03T16:30:00.000Z')

            const now = nowSg()
            expect(now.timeZone).toBe('Asia/Singapore')
            expect(todaySgDateOnly()).toBe('2026-02-04')
        })
    })

    describe('parseDateOnlyInTz', () => {
        it('should parse valid date-only', () => {
            const d = parseDateOnlyInTz('2026-02-04')
            expect(d.getFullYear()).toBe(2026)
            expect(d.getMonth()).toBe(1) // Feb (0-based)
            expect(d.getDate()).toBe(4)
            expect(d.getHours()).toBe(0)
        })

        it('should throw for invalid date-only', () => {
            expect(() => parseDateOnlyInTz('2026/02/04')).toThrow()
            expect(() => parseDateOnlyInTz('2026-2-4')).toThrow()
            expect(() => parseDateOnlyInTz('invalid')).toThrow()
        })
    })

    describe('startOfDayInTz / endOfDayInTz', () => {
        it('should return correct day boundaries', () => {
            const start = startOfDayInTz('2026-02-04')
            const end = endOfDayInTz('2026-02-04')

            expect(start.getHours()).toBe(0)
            expect(start.getMinutes()).toBe(0)
            expect(start.getSeconds()).toBe(0)
            expect(start.getMilliseconds()).toBe(0)

            expect(end.getHours()).toBe(23)
            expect(end.getMinutes()).toBe(59)
            expect(end.getSeconds()).toBe(59)
            expect(end.getMilliseconds()).toBe(999)
        })
    })

    describe('toUtcIso', () => {
        it('should convert date to UTC ISO', () => {
            // SG 2026-02-04 00:00 -> UTC 2026-02-03 16:00
            const d = parseDateOnlyInTz('2026-02-04')
            const iso = toUtcIso(d)
            expect(iso).toBe('2026-02-03T16:00:00.000Z')
        })
    })

    describe('toUtcRangeFromDateOnly', () => {
        it('should return UTC range for date-only', () => {
            const { startUtc, endUtc } = toUtcRangeFromDateOnly('2026-02-04')
            expect(startUtc).toBe('2026-02-03T16:00:00.000Z')
            expect(endUtc).toBe('2026-02-04T15:59:59.999Z')
        })
    })

    describe('toSgDateOnly', () => {
        it('should convert UTC date to SG date-only', () => {
            const utc = new Date('2026-02-03T16:30:00.000Z')
            const sgDateOnly = toSgDateOnly(utc)
            expect(sgDateOnly).toBe('2026-02-04')
        })
    })

    describe('formatBusinessDateEnSg', () => {
        it('should format date-only string in SG', () => {
            const formatted = formatBusinessDateEnSg('2026-02-01')
            expect(formatted).toBe('01 Feb 2026')
        })

        it('should format UTC date in SG', () => {
            const utc = new Date('2026-02-01T12:00:00.000Z')
            const formatted = formatBusinessDateEnSg(utc)
            expect(formatted).toBe('01 Feb 2026')
        })
    })

    describe('BUSINESS_TZ', () => {
        it('should return configured business timezone', () => {
            expect(BUSINESS_TZ()).toBe('Asia/Singapore')
        })
    })
})
