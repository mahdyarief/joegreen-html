import { Op, Transaction } from 'sequelize'
import { CUSTOMER } from '../../constants/AppConstants'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { bulkIdsSchema } from '../../schemas/CommonSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { CustomerModel } from '../../models/CustomerModel'
import { customerDeleteGuardHelper } from './helpers/CustomerDeleteGuardHelper'

/**
 * BulkSoftDeleteCustomerUseCase
 *
 * Soft-deletes multiple customers by validating targets first, then executing
 * one bulk SQL update that mutates unique fields and marks the rows deleted.
 */
export class BulkSoftDeleteCustomerUseCase {
    async execute(input: unknown): Promise<{ count: number }> {
        // Step 1: validate the bulk payload.
        const dto = validateAllOrThrow(bulkIdsSchema, input)
        const { Customer, sequelize } = DB_PRIMARY

        // Step 2: load and validate all target customers before opening the transaction.
        const customers = await Customer.findAll({
            where: {
                id: {
                    [Op.in]: dto.ids,
                },
            },
        })

        if (customers.length !== dto.ids.length) {
            throw entityNotFound('Customer')
        }

        // Step 3: enforce business guards before mutating/deleting.
        customerDeleteGuardHelper.ensureCustomersAreNotLinkedToBc(customers)
        await customerDeleteGuardHelper.ensureCustomersAreNotAssignedToAccounts(customers)
        await customerDeleteGuardHelper.ensureCustomersAreNotAssignedToProjects(customers)

        await sequelize.transaction(async (transaction: Transaction) => {
            // Step 4: mutate unique customer fields and mark the rows deleted in one query.
            await softDeleteHelper.bulkSoftDeleteById(Customer.getTableName() as string, customers.map((customer: CustomerModel) => ({
                id: customer.id,
                values: {
                    company: softDeleteHelper.buildDeletedUniqueValue(customer.company, CUSTOMER.FIELD_MAX_LENGTH.COMPANY),
                    registrationNumber: softDeleteHelper.buildDeletedUniqueValue(
                        customer.registrationNumber,
                        CUSTOMER.FIELD_MAX_LENGTH.REGISTRATION_NUMBER
                    ),
                },
            })), transaction)
        })

        return { count: dto.ids.length }
    }
}

export const bulkSoftDeleteCustomerUseCase = new BulkSoftDeleteCustomerUseCase()
