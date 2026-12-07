/**
 * ResetPasswordHelper Unit Tests
 */
import { describe, it, expect, vi } from 'vitest'

vi.mock('../../../../src/config/AllConfig', () => ({
    default: {
        env: {
            RESET_PASSWORD_TTL_MIN: 60,
            FE_BASE_URL: 'https://example.com',
            RESET_PASSWORD_PATH: '/reset-password',
        },
    },
}))

import {
    RESET_PASSWORD_KEYS,
    getResetTtlMinutes,
    hashResetToken,
    buildResetLink,
} from '../../../../src/helpers/auth/ResetPasswordHelper'

describe('ResetPasswordHelper', () => {
    describe('RESET_PASSWORD_KEYS', () => {
        it('should build token and user keys', () => {
            expect(RESET_PASSWORD_KEYS.token('abc')).toBe('reset_password:token:abc')
            expect(RESET_PASSWORD_KEYS.user('user-1')).toBe('reset_password:user:user-1')
        })
    })

    describe('getResetTtlMinutes', () => {
        it('should return TTL from config', () => {
            expect(getResetTtlMinutes()).toBe(60)
        })
    })

    describe('hashResetToken', () => {
        it('should return sha256 hex hash', () => {
            const hash = hashResetToken('raw-token')
            expect(hash).toMatch(/^[a-f0-9]{64}$/)
        })
    })

    describe('buildResetLink', () => {
        it('should build link with base url and path', () => {
            const link = buildResetLink('token123')
            expect(link).toBe('https://example.com/reset-password?token=token123')
        })
    })
})
