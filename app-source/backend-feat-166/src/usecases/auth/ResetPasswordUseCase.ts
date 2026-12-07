/**
 * ResetPasswordUseCase
 *
 * Resets account password using a one-time token:
 * - Validates payload
 * - Verifies token in cache
 * - Updates password
 * - Clears reset token + invalidates auth session
 */
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { ResetPasswordSchema } from '../../schemas/AuthSchema'
import { cacheHelper } from '../../helpers/CacheHelper'
import { badRequest } from '../../helpers/ErrorHelper'
import { passwordHelper } from '../../helpers/PasswordHelper'
import { authHelper } from '../../helpers/AuthHelper'
import { STATUS } from '../../constants/AppConstants'
import { RESET_PASSWORD_KEYS, hashResetToken } from '../../helpers/auth/ResetPasswordHelper'

export class ResetPasswordUseCase {
    /**
     * Reset account password with a valid token.
     *
     * @param input - Request payload (expects { token, newPassword, confirmPassword })
     * @returns void
     */
    async execute(input: unknown): Promise<void> {
        // 1. Validate input
        const dto = validateAllOrThrow(ResetPasswordSchema, input)

        // 2. Resolve token to accountId
        const hashedToken = hashResetToken(dto.token)
        const tokenKey = RESET_PASSWORD_KEYS.token(hashedToken)
        const accountId = await cacheHelper.get(tokenKey)

        // 3. Reject invalid/expired token
        if (!accountId) {
            throw badRequest('InvalidOrExpiredToken')
        }

        // 4. Ensure account still exists and active
        const { Account } = DB_PRIMARY
        const account = await Account.findByPk(accountId, {
            attributes: ['id', 'status'],
        })

        if (!account) {
            throw badRequest('InvalidOrExpiredToken')
        }

        if (account.status !== STATUS.ACTIVE) {
            throw badRequest('AccountInactive')
        }

        // 5. Hash and update new password
        const hashedPassword = await passwordHelper.hash(dto.newPassword)
        await Account.update(
            { password: hashedPassword },
            { where: { id: accountId } }
        )

        // 6. Clear token + invalidate session
        await Promise.all([
            cacheHelper.delete(tokenKey),
            cacheHelper.delete(RESET_PASSWORD_KEYS.user(accountId)),
            authHelper.invalidateUserSession(accountId),
        ])
    }
}

export const resetPasswordUseCase = new ResetPasswordUseCase()
