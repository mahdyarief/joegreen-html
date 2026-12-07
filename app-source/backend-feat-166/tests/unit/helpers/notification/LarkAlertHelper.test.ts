import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
    post: vi.fn(),
    claimCooldown: vi.fn(),
    claimRateLimit: vi.fn(),
    releaseCooldown: vi.fn(),
    config: {
        env: {
            LARK_ALERT_ENABLED: true,
            LARK_ALERT_ENVIRONMENT: 'DEVELOPMENT',
            LARK_ALERT_TIME_ZONE: 'Asia/Jakarta',
            LARK_ALERT_WEBHOOK_URL: 'https://open.larksuite.com/test-webhook',
            LARK_ALERT_SIGNING_SECRET: '',
            LARK_ALERT_COOLDOWN_SECONDS: 900,
            LARK_ALERT_TIMEOUT_MS: 5000,
            LARK_ALERT_RATE_LIMIT_PER_MINUTE: 20,
            LARK_ALERT_LOG_CENTER_URL: 'https://panel.test/settings/bc-integration-logs',
            LARK_ALERT_MENTION_ALL_ENABLED: false,
        },
    },
}))

vi.mock('axios', () => ({
    default: {
        post: mocks.post,
        isAxiosError: (error: unknown) => Boolean(
            error && typeof error === 'object' && 'isAxiosError' in error
        ),
    },
}))

vi.mock('../../../../src/config/AllConfig', () => ({ default: mocks.config }))
vi.mock('../../../../src/telemetry/logger', () => ({
    default: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))
vi.mock('../../../../src/helpers/notification/LarkAlertThrottler', () => ({
    claimAlertCooldown: mocks.claimCooldown,
    claimAlertRateLimit: mocks.claimRateLimit,
    releaseAlertCooldown: mocks.releaseCooldown,
}))

import {
    buildLarkPayload,
    buildLogCenterUrl,
    createSignature,
    formatAlertOccurredAt,
    sanitizeAlertText,
    sendBackendBcRequestFailedAlert,
} from '../../../../src/helpers/LarkAlertHelper'

const occurredAt = new Date('2026-01-01T00:00:00.000Z')

describe('LarkAlertHelper', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.useRealTimers()
        mocks.config.env.LARK_ALERT_ENABLED = true
        mocks.config.env.LARK_ALERT_WEBHOOK_URL = 'https://open.larksuite.com/test-webhook'
        mocks.config.env.LARK_ALERT_SIGNING_SECRET = ''
        mocks.config.env.LARK_ALERT_MENTION_ALL_ENABLED = false
        mocks.claimCooldown.mockResolvedValue(true)
        mocks.claimRateLimit.mockResolvedValue(true)
        mocks.releaseCooldown.mockResolvedValue(undefined)
        mocks.post.mockResolvedValue({ data: { code: 0 } })
    })

    afterEach(() => vi.useRealTimers())

    it('creates the expected signed-webhook signature', () => {
        expect(createSignature('1700000000', 'test-secret')).toBe(
            'mbm4Y4oluIPQ00qlBIhX8vAZ0EKv3nw0LuTb91jPL84='
        )
    })

    it('does not claim throttle state or call Lark when alerting is disabled', async () => {
        mocks.config.env.LARK_ALERT_ENABLED = false

        await sendBackendBcRequestFailedAlert({
            operation: 'GET_CUSTOMERS',
            companyRole: 'SALES',
            errorCode: 'BC_HTTP_500',
            errorMessage: 'Unavailable',
        })

        expect(mocks.claimCooldown).not.toHaveBeenCalled()
        expect(mocks.claimRateLimit).not.toHaveBeenCalled()
        expect(mocks.post).not.toHaveBeenCalled()
    })

    it('does not claim throttle state or call Lark when the webhook is missing', async () => {
        mocks.config.env.LARK_ALERT_WEBHOOK_URL = ''

        await sendBackendBcRequestFailedAlert({
            operation: 'GET_CUSTOMERS',
            companyRole: 'SALES',
            errorCode: 'BC_HTTP_500',
            errorMessage: 'Unavailable',
        })

        expect(mocks.claimCooldown).not.toHaveBeenCalled()
        expect(mocks.claimRateLimit).not.toHaveBeenCalled()
        expect(mocks.post).not.toHaveBeenCalled()
    })

    it('sanitizes credentials and truncates long external text', () => {
        expect(sanitizeAlertText('Bearer abc.def password=secret token:xyz')).toBe(
            'Bearer [REDACTED] password=[REDACTED] token=[REDACTED]'
        )
        expect(sanitizeAlertText('abcdefghijklmnop', 10)).toBe('abcdefg...')
    })

    it('keeps safe URL context and redacts only URL credentials', () => {
        expect(sanitizeAlertText(
            'https://bc.test/v2.0/companies(company-id)?tenant=tenant-id&aid=FIN&access_token=private-token'
        )).toBe(
            'https://bc.test/v2.0/companies(company-id)?tenant=tenant-id&aid=FIN&access_token=[REDACTED]'
        )
        expect(sanitizeAlertText(
            'https://user:private-password@bc.test/v2.0/companies(company-id)'
        )).toBe(
            'https://[REDACTED]@bc.test/v2.0/companies(company-id)'
        )
    })

    it('formats operator time in WIB and preserves canonical UTC', () => {
        expect(formatAlertOccurredAt(occurredAt)).toBe(
            'Occurred at 01 Jan 2026, 07:00:00 WIB\nUTC: 2026-01-01T00:00:00.000Z'
        )
    })

    it('builds an exact Run ID Log Center link', () => {
        expect(buildLogCenterUrl('105')).toBe(
            'https://panel.test/settings/bc-integration-logs?search=105&searchField=RUN_ID'
        )
    })

    it('renders dynamic content as plain text and mention-all only when enabled', () => {
        const event = {
            code: 'BC_QUEUE_ENQUEUE_FAILED',
            title: 'BC Integration Alert',
            runId: '105',
            errorCode: 'QUEUE_ENQUEUE_FAILED',
            errorMessage: '<at id=all></at> Bearer private-token',
            occurredAt,
        }

        const withoutMention = buildLarkPayload(event) as any
        expect(withoutMention.card.elements[1].text.tag).toBe('plain_text')
        expect(JSON.stringify(withoutMention)).not.toContain('private-token')
        expect(withoutMention.card.elements.some((element: any) => element.text?.tag === 'lark_md'))
            .toBe(false)

        mocks.config.env.LARK_ALERT_MENTION_ALL_ENABLED = true
        const withMention = buildLarkPayload(event) as any
        expect(withMention.card.elements[0]).toEqual({
            tag: 'div',
            text: { tag: 'lark_md', content: '<at id=all></at>' },
        })
    })

    it('does not expose fields outside the alert allow-list', () => {
        const payload = buildLarkPayload({
            code: 'BACKEND_BC_REQUEST_FAILED',
            title: 'BC Request Alert',
            operation: 'GET_CUSTOMERS',
            companyRole: 'SALES',
            errorCode: 'BC_HTTP_500',
            errorMessage: 'Unavailable',
            occurredAt,
            requestPayload: 'RAW_REQUEST_MARKER',
            responsePayload: 'RAW_RESPONSE_MARKER',
        } as any)

        expect(JSON.stringify(payload)).not.toContain('RAW_REQUEST_MARKER')
        expect(JSON.stringify(payload)).not.toContain('RAW_RESPONSE_MARKER')
    })

    it('retries one transient delivery failure and then succeeds', async () => {
        vi.useFakeTimers()
        mocks.post
            .mockRejectedValueOnce({ isAxiosError: true })
            .mockResolvedValueOnce({ data: { code: 0 } })

        const delivery = sendBackendBcRequestFailedAlert({
            operation: 'GET_CUSTOMERS',
            companyRole: 'SALES',
            errorCode: 'BC_NETWORK_ERROR',
            errorMessage: 'Network unavailable',
        })
        await vi.advanceTimersByTimeAsync(250)
        await delivery

        expect(mocks.post).toHaveBeenCalledTimes(2)
        expect(mocks.releaseCooldown).not.toHaveBeenCalled()
    })

    it.each([429, 500])('retries HTTP %i once', async (status) => {
        vi.useFakeTimers()
        mocks.post
            .mockRejectedValueOnce({ isAxiosError: true, response: { status } })
            .mockResolvedValueOnce({ data: { code: 0 } })

        const delivery = sendBackendBcRequestFailedAlert({
            operation: 'GET_ITEMS',
            companyRole: 'SALES',
            errorCode: `BC_HTTP_${status}`,
            errorMessage: 'BC unavailable',
        })
        await vi.advanceTimersByTimeAsync(250)
        await delivery

        expect(mocks.post).toHaveBeenCalledTimes(2)
    })

    it('does not retry a terminal response and releases the cooldown', async () => {
        mocks.post.mockRejectedValueOnce({ isAxiosError: true, response: { status: 400 } })

        await sendBackendBcRequestFailedAlert({
            operation: 'POST_ORDER',
            companyRole: 'SALES',
            errorCode: 'BC_HTTP_400',
            errorMessage: 'Rejected',
        })

        expect(mocks.post).toHaveBeenCalledTimes(1)
        expect(mocks.releaseCooldown).toHaveBeenCalledTimes(1)
    })

    it('does not retry a valid response rejected by Lark', async () => {
        mocks.post.mockResolvedValueOnce({ data: { code: 19021 } })

        await sendBackendBcRequestFailedAlert({
            operation: 'GET_ITEMS',
            companyRole: 'SALES',
            errorCode: 'BC_HTTP_500',
            errorMessage: 'Unavailable',
        })

        expect(mocks.post).toHaveBeenCalledTimes(1)
        expect(mocks.releaseCooldown).toHaveBeenCalledTimes(1)
    })

    it('retains the cooldown when the global storm limit rejects delivery', async () => {
        mocks.claimRateLimit.mockResolvedValueOnce(false)

        await sendBackendBcRequestFailedAlert({
            operation: 'GET_ITEMS',
            companyRole: 'SALES',
            errorCode: 'BC_HTTP_500',
            errorMessage: 'Unavailable',
        })

        expect(mocks.post).not.toHaveBeenCalled()
        expect(mocks.releaseCooldown).not.toHaveBeenCalled()
    })

    it('suppresses a repeated dependency issue during its cooldown', async () => {
        mocks.claimCooldown.mockResolvedValueOnce(true).mockResolvedValueOnce(false)

        const params = {
            operation: 'GET_CUSTOMERS',
            companyRole: 'SALES',
            dependency: 'Redis' as const,
            errorCode: 'REDIS_UNAVAILABLE',
            errorMessage: 'Redis dependency prevented direct Business Central communication',
        }
        await sendBackendBcRequestFailedAlert(params)
        await sendBackendBcRequestFailedAlert(params)

        expect(mocks.post).toHaveBeenCalledTimes(1)
        expect(mocks.claimRateLimit).toHaveBeenCalledTimes(1)
    })
})
