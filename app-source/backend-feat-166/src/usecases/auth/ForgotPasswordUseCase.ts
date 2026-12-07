/**
 * ForgotPasswordUseCase
 *
 * Handles the "forgot password" flow:
 * - Validates request payload
 * - Silently ignores unknown/inactive accounts (no email existence leak)
 * - Generates a one-time reset token (raw token never stored)
 * - Stores hashed token + reverse lookup in cache with TTL
 * - Sends reset email asynchronously
 */
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { ForgotPasswordSchema } from '../../schemas/AuthSchema'
import { cacheHelper } from '../../helpers/CacheHelper'
import { emailService } from '../../helpers/email/EmailService'
import { fireAndForget } from '../../helpers/SafeExecute'
import { STATUS } from '../../constants/AppConstants'
import crypto from 'crypto'
import {
    RESET_PASSWORD_KEYS,
    buildResetLink,
    getResetTtlMinutes,
    hashResetToken,
} from '../../helpers/auth/ResetPasswordHelper'

export class ForgotPasswordUseCase {
    /**
     * Execute forgot password flow.
     *
     * @param input - Request payload (expects { email })
     * @returns void
     */
    async execute(input: unknown): Promise<void> {
        // 1. Validate input
        const dto = validateAllOrThrow(ForgotPasswordSchema, input)

        // 2. Lookup account by email (do not leak existence)
        const { Account } = DB_PRIMARY
        const account = await Account.findOne({
            where: { email: dto.email },
            attributes: ['id', 'status'],
        })

        // 3. Silently ignore if not found or inactive
        if (!account || account.status !== STATUS.ACTIVE) {
            return
        }

        // 4. Resolve TTL
        const ttlMinutes = getResetTtlMinutes()
        const ttlSeconds = ttlMinutes * 60

        // 5. Invalidate existing token for this account (one active token max)
        const userKey = RESET_PASSWORD_KEYS.user(account.id)
        const existingTokenHash = await cacheHelper.get(userKey)
        if (existingTokenHash) {
            await cacheHelper.delete(RESET_PASSWORD_KEYS.token(existingTokenHash))
        }

        // 6. Generate new token (store hash only)
        const rawToken = crypto.randomBytes(32).toString('hex')
        const hashedToken = hashResetToken(rawToken)

        // 7. Store token & reverse lookup with TTL
        await Promise.all([
            cacheHelper.set(RESET_PASSWORD_KEYS.token(hashedToken), account.id, ttlSeconds),
            cacheHelper.set(userKey, hashedToken, ttlSeconds),
        ])

        // 8. Build reset link
        const resetLink = buildResetLink(rawToken)

        // 9. Send email (fire-and-forget)
        fireAndForget('Email:ForgotPassword', async () => {
            await emailService.sendTemplate('forgotPassword', {
                to: dto.email,
                data: { resetLink, ttlMinutes },
            })
        })
    }
}

export const forgotPasswordUseCase = new ForgotPasswordUseCase()
