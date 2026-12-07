/**
 * GetCustomerUseCase - Get a single customer (company) by ID
 * Includes associated projects (id, name, BSO status) and counts
 */
import { entityNotFound } from '../../helpers/ErrorHelper'
import { DeletedScopeType, DELETED_SCOPE } from '../../schemas/CommonSchema'
import { CustomerModel } from '../../models/CustomerModel'

export class GetCustomerUseCase {
    /**
     * Load one customer by id, then apply the requested deleted-scope contract
     * against the fetched row.
     */
    async execute(id: string, deletedScope: DeletedScopeType = DELETED_SCOPE.ACTIVE): Promise<CustomerModel> {
        const { Customer, Project, Account } = DB_PRIMARY

        // Step 1: load the row from the full dataset so scope checks stay in one code path.
        const customerPromise = Customer.findByPk(id, {
            paranoid: false,
            include: [
                {
                    model: Project,
                    as: 'Projects',
                    attributes: ['id', 'name', 'code', 'status', 'bsoStatus'],
                },
            ],
        })

        // Step 2: resolve record and derived counters in parallel.
        const [customer, projectCount, accountCount] = await Promise.all([
            customerPromise,
            Project.count({ where: { CustomerId: id } }),
            Account.count({ where: { CustomerId: id } }),
        ])

        // Step 3: fail fast when no matching customer is found.
        if (!customer) {
            throw entityNotFound('Customer')
        }

        // Step 4: enforce the deleted scope against the fetched row.
        if (deletedScope === DELETED_SCOPE.ACTIVE && customer.deletedAt) {
            throw entityNotFound('Customer')
        }

        if (deletedScope === DELETED_SCOPE.DELETED && !customer.deletedAt) {
            throw entityNotFound('Customer')
        }

        // Step 5: attach computed counts so they appear in API output.
        customer.setDataValue('projectCount', projectCount)
        customer.setDataValue('accountCount', accountCount)

        return customer
    }
}

// Singleton export
export const getCustomerUseCase = new GetCustomerUseCase()
