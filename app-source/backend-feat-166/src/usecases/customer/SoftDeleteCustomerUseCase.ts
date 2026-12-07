import { Transaction } from 'sequelize'
import { CUSTOMER } from '../../constants/AppConstants'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { customerDeleteGuardHelper } from './helpers/CustomerDeleteGuardHelper'

/**
 * SoftDeleteCustomerUseCase
 *
 * Soft-deletes one customer and mutates its unique fields so new active
 * records can safely reuse the original values.
 */
export class SoftDeleteCustomerUseCase {
    async execute(id: string): Promise<void> {
        const { Customer, sequelize } = DB_PRIMARY

        // Step 1: ensure the target customer still exists as an active row.
        const customer = await Customer.findByPk(id)
        if (!customer) {
            throw entityNotFound('Customer')
        }

        // Step 2: enforce business guards before mutating/deleting.
        customerDeleteGuardHelper.ensureCustomerIsNotLinkedToBc(customer)
        await customerDeleteGuardHelper.ensureCustomerIsNotAssignedToAccounts(customer.id)
        await customerDeleteGuardHelper.ensureCustomerIsNotAssignedToProjects(customer.id)

        // Step 3: mutate unique fields and soft-delete atomically.
        await sequelize.transaction(async (transaction: Transaction) => {
            await softDeleteHelper.softDeleteWithUniqueMutation(customer, [
                { field: 'company', maxLength: CUSTOMER.FIELD_MAX_LENGTH.COMPANY },
                { field: 'registrationNumber', maxLength: CUSTOMER.FIELD_MAX_LENGTH.REGISTRATION_NUMBER },
            ], transaction)
        })
    }
}

export const softDeleteCustomerUseCase = new SoftDeleteCustomerUseCase()
