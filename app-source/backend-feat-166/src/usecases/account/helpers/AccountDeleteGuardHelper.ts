import { badRequest } from '../../../helpers/ErrorHelper'
import { ACCOUNT } from '../../../constants/AppConstants'
import { AccountModel } from '../../../models/AccountModel'

const ACCOUNT_SELF_DELETE_BLOCKED_KEY = 'AccountSelfDeleteNotAllowed'
const PROTECTED_ACCOUNT_DELETE_BLOCKED_KEY = 'ProtectedAccountCannotBeDeleted'

/**
 * AccountDeleteGuardHelper
 *
 * Encapsulates account-specific business guards that must pass before an
 * account can be soft-deleted.
 */
export class AccountDeleteGuardHelper {
    /**
     * Block self-delete for the currently authenticated account.
     */
    ensureNotSelfDelete(targetAccountId: string, actorAccountId: string): void {
        if (targetAccountId === actorAccountId) {
            throw badRequest(ACCOUNT_SELF_DELETE_BLOCKED_KEY)
        }
    }

    /**
     * Block delete for protected seeded accounts.
     */
    ensureAccountIsNotProtected(account: Pick<AccountModel, 'email'>): void {
        if (account.email.toLowerCase() === ACCOUNT.PROTECTED_EMAIL.ADMIN.toLowerCase()) {
            throw badRequest(PROTECTED_ACCOUNT_DELETE_BLOCKED_KEY)
        }
    }

    /**
     * Block bulk delete when the payload contains the actor account.
     */
    ensureAccountsDoNotIncludeSelf(accounts: AccountModel[], actorAccountId: string): void {
        const hasSelf = accounts.some((account) => account.id === actorAccountId)
        if (hasSelf) {
            throw badRequest(ACCOUNT_SELF_DELETE_BLOCKED_KEY)
        }
    }

    /**
     * Block bulk delete when any protected seeded account is included.
     * Uses the first offending row for deterministic behavior.
     */
    ensureAccountsAreNotProtected(accounts: AccountModel[]): void {
        const protectedAccount = accounts.find((account) =>
            account.email.toLowerCase() === ACCOUNT.PROTECTED_EMAIL.ADMIN.toLowerCase()
        )

        if (protectedAccount) {
            throw badRequest(PROTECTED_ACCOUNT_DELETE_BLOCKED_KEY)
        }
    }
}

export const accountDeleteGuardHelper = new AccountDeleteGuardHelper()
