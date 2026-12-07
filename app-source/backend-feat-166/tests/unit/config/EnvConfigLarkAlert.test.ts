import { afterEach, describe, expect, it, vi } from 'vitest'

import EnvConfig from '../../../src/config/EnvConfig'

describe('EnvConfig Lark alert settings', () => {
    afterEach(() => vi.unstubAllEnvs())

    it('uses safe defaults for invalid numeric and timezone values', () => {
        vi.stubEnv('LARK_ALERT_COOLDOWN_SECONDS', '0')
        vi.stubEnv('LARK_ALERT_TIMEOUT_MS', '10001')
        vi.stubEnv('LARK_ALERT_RATE_LIMIT_PER_MINUTE', 'invalid')
        vi.stubEnv('LARK_ALERT_TIME_ZONE', 'Not/A-Timezone')

        const env = EnvConfig()

        expect(env.LARK_ALERT_COOLDOWN_SECONDS).toBe(900)
        expect(env.LARK_ALERT_TIMEOUT_MS).toBe(5000)
        expect(env.LARK_ALERT_RATE_LIMIT_PER_MINUTE).toBe(20)
        expect(env.LARK_ALERT_TIME_ZONE).toBe('Asia/Jakarta')
    })

    it('accepts valid bounded values and deployment labels', () => {
        vi.stubEnv('LARK_ALERT_ENABLED', 'true')
        vi.stubEnv('LARK_ALERT_ENVIRONMENT', 'UAT')
        vi.stubEnv('LARK_ALERT_TIME_ZONE', 'Asia/Singapore')
        vi.stubEnv('LARK_ALERT_COOLDOWN_SECONDS', '3600')
        vi.stubEnv('LARK_ALERT_TIMEOUT_MS', '8000')
        vi.stubEnv('LARK_ALERT_RATE_LIMIT_PER_MINUTE', '50')
        vi.stubEnv('LARK_ALERT_MENTION_ALL_ENABLED', 'true')

        const env = EnvConfig()

        expect(env).toMatchObject({
            LARK_ALERT_ENABLED: true,
            LARK_ALERT_ENVIRONMENT: 'UAT',
            LARK_ALERT_TIME_ZONE: 'Asia/Singapore',
            LARK_ALERT_COOLDOWN_SECONDS: 3600,
            LARK_ALERT_TIMEOUT_MS: 8000,
            LARK_ALERT_RATE_LIMIT_PER_MINUTE: 50,
            LARK_ALERT_MENTION_ALL_ENABLED: true,
        })
    })

    it('falls back to APP_ENV when the alert environment is omitted', () => {
        vi.stubEnv('APP_ENV', 'staging')
        vi.stubEnv('LARK_ALERT_ENVIRONMENT', '')

        expect(EnvConfig().LARK_ALERT_ENVIRONMENT).toBe('staging')
    })
})
