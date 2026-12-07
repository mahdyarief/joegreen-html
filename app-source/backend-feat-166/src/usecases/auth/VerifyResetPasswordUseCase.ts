/**
 * VerifyResetPasswordUseCase
 *
 * Validates a reset token by checking its hashed form in cache.
 * Returns { valid: true } if token exists, otherwise throws 400.
 */
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { ResetPasswordVerifySchema } from '../../schemas/AuthSchema'
import { cacheHelper } from '../../helpers/CacheHelper'
import { badRequest } from '../../helpers/ErrorHelper'
import { RESET_PASSWORD_KEYS, hashResetToken } from '../../helpers/auth/ResetPasswordHelper'

export class VerifyResetPasswordUseCase {
    /**
     * Verify a reset token.
     *
     * @param input - Request payload (expects { token })
     * @returns { valid: true } when token exists
     */
    async execute(input: unknown): Promise<{ valid: true }> {
        // 1. Validate input
        const dto = validateAllOrThrow(ResetPasswordVerifySchema, input)
        // 2. Hash token and lookup in cache
        const hashedToken = hashResetToken(dto.token)
        const accountId = await cacheHelper.get(RESET_PASSWORD_KEYS.token(hashedToken))

        // 3. Reject invalid/expired token
        if (!accountId) {
            throw badRequest('InvalidOrExpiredToken')
        }

        // 4. Token is valid
        return { valid: true }
    }
}

export const verifyResetPasswordUseCase = new VerifyResetPasswordUseCase()
