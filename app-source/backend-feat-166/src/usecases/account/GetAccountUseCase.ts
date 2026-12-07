/**
 * GetAccountUseCase - Get a single account by ID
 * Includes Role, Customer (if applicable), and Projects (if customer role)
 * Note: Password is excluded by default scope
 */
import { entityNotFound } from '../../helpers/ErrorHelper'
import { DeletedScopeType, DELETED_SCOPE } from '../../schemas/CommonSchema'
import { AccountModel } from '../../models/AccountModel'

export class GetAccountUseCase {
    /**
     * Load one account by id, then apply the requested deleted-scope contract
     * against the fetched row.
     */
    async execute(id: string, deletedScope: DeletedScopeType = DELETED_SCOPE.ACTIVE): Promise<AccountModel> {
        const { Account, Role, Customer, Project } = DB_PRIMARY

        // Step 1: load the row from the full dataset so scope checks stay in one code path.
        const account = await Account.findByPk(id, {
            paranoid: false,
            include: [
                {
                    model: Role,
                    as: 'Role',
                    attributes: ['id', 'name'],
                },
                {
                    model: Customer,
                    as: 'Customer',
                    required: false,  // Optional - only present for customer role accounts
                    attributes: ['id', 'company', 'registrationNumber'],
                },
                {
                    model: Project,
                    as: 'Projects',
                    attributes: ['id', 'name'],
                    through: { attributes: [] },  // Don't include junction table attributes
                    required: false,
                },
            ],
        })

        // Step 2: fail fast when no matching account is found.
        if (!account) {
            throw entityNotFound('Account')
        }

        // Step 3: enforce the deleted scope against the fetched row.
        if (deletedScope === DELETED_SCOPE.ACTIVE && account.deletedAt) {
            throw entityNotFound('Account')
        }

        if (deletedScope === DELETED_SCOPE.DELETED && !account.deletedAt) {
            throw entityNotFound('Account')
        }

        return account
    }
}

// Singleton export
export const getAccountUseCase = new GetAccountUseCase()
