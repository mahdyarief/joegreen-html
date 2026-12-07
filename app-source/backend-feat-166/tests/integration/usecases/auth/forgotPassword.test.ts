/**
 * Forgot/Reset Password Integration Tests
 */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import {
    forgotPasswordUseCase,
    verifyResetPasswordUseCase,
    resetPasswordUseCase,
} from '../../../../src/usecases/auth'
import { createTestInternalAccount } from '../../../fixtures'
import { cleanTablesAndReseed } from '../../../setup'
import { cacheHelper } from '../../../../src/helpers/CacheHelper'
import { RESET_PASSWORD_KEYS, hashResetToken } from '../../../../src/helpers/auth/ResetPasswordHelper'
import { passwordHelper } from '../../../../src/helpers/PasswordHelper'

describe('Auth - Forgot/Reset Password', () => {
    beforeAll(async () => {
        await cleanTablesAndReseed('tb_project_account', 'tb_account', 'tb_project', 'tb_customer', 'tb_sequence')
    })

    beforeEach(async () => {
        await cacheHelper.clear()
    })

    describe('ForgotPassword', () => {
        it('should not create token for unknown email', async () => {
            const account = await createTestInternalAccount()

            await forgotPasswordUseCase.execute({ email: 'unknown@example.com' })

            const userKey = RESET_PASSWORD_KEYS.user(account.id)
            const tokenHash = await cacheHelper.get(userKey)
            expect(tokenHash).toBeNull()
        })

        it('should not create token for inactive account', async () => {
            const email = 'inactive-user@example.com'
            const account = await createTestInternalAccount({ status: 'INACTIVE', email })

            await forgotPasswordUseCase.execute({ email })

            const userKey = RESET_PASSWORD_KEYS.user(account.id)
            const tokenHash = await cacheHelper.get(userKey)
            expect(tokenHash).toBeNull()
        })

        it('should create token for active account', async () => {
            const email = 'active-user@example.com'
            const account = await createTestInternalAccount({ email })

            await forgotPasswordUseCase.execute({ email })

            const userKey = RESET_PASSWORD_KEYS.user(account.id)
            const tokenHash = await cacheHelper.get(userKey)
            expect(tokenHash).toBeTruthy()

            const tokenKey = RESET_PASSWORD_KEYS.token(tokenHash)
            const storedAccountId = await cacheHelper.get(tokenKey)
            expect(storedAccountId).toBe(account.id)
        })

        it('should replace token on repeated request', async () => {
            const email = 'repeat-user@example.com'
            const account = await createTestInternalAccount({ email })

            await forgotPasswordUseCase.execute({ email })
            const firstHash = await cacheHelper.get(RESET_PASSWORD_KEYS.user(account.id))

            await forgotPasswordUseCase.execute({ email })
            const secondHash = await cacheHelper.get(RESET_PASSWORD_KEYS.user(account.id))

            expect(firstHash).toBeTruthy()
            expect(secondHash).toBeTruthy()
            expect(secondHash).not.toBe(firstHash)

            const oldTokenKey = RESET_PASSWORD_KEYS.token(firstHash)
            const oldTokenValue = await cacheHelper.get(oldTokenKey)
            expect(oldTokenValue).toBeNull()
        })
    })

    describe('VerifyResetPassword', () => {
        it('should validate token when present', async () => {
            const account = await createTestInternalAccount()
            const rawToken = 'raw-token-verify'
            const hashed = hashResetToken(rawToken)

            await cacheHelper.set(RESET_PASSWORD_KEYS.token(hashed), account.id, 3600)

            const result = await verifyResetPasswordUseCase.execute({ token: rawToken })
            expect(result.valid).toBe(true)
        })

        it('should reject invalid token', async () => {
            await expect(
                verifyResetPasswordUseCase.execute({ token: 'invalid-token' })
            ).rejects.toThrow()
        })
    })

    describe('ResetPassword', () => {
        it('should reset password and clear cache', async () => {
            const account = await createTestInternalAccount()
            const rawToken = 'raw-token-reset'
            const hashed = hashResetToken(rawToken)

            await cacheHelper.set(RESET_PASSWORD_KEYS.token(hashed), account.id, 3600)
            await cacheHelper.set(RESET_PASSWORD_KEYS.user(account.id), hashed, 3600)

            await resetPasswordUseCase.execute({
                token: rawToken,
                newPassword: 'NewPassword123!',
                confirmPassword: 'NewPassword123!',
            })

            const { Account } = (global as any).DB_PRIMARY
            const updated = await Account.scope('withPassword').findByPk(account.id)
            const isValid = await passwordHelper.verify('NewPassword123!', updated.password)
            expect(isValid).toBe(true)

            const tokenValue = await cacheHelper.get(RESET_PASSWORD_KEYS.token(hashed))
            const userValue = await cacheHelper.get(RESET_PASSWORD_KEYS.user(account.id))
            expect(tokenValue).toBeNull()
            expect(userValue).toBeNull()
        })

        it('should reject invalid token', async () => {
            await expect(
                resetPasswordUseCase.execute({
                    token: 'invalid-token',
                    newPassword: 'NewPassword123!',
                    confirmPassword: 'NewPassword123!',
                })
            ).rejects.toThrow()
        })
    })
})
