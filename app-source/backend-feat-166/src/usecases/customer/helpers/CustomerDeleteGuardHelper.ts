import { col, fn, Op } from 'sequelize'
import { badRequestWithParams, conflictErrorWithParams } from '../../../helpers/ErrorHelper'
import { CustomerModel } from '../../../models/CustomerModel'

const BC_LINKED_CUSTOMER_CANNOT_BE_DELETED_KEY = 'BcLinkedCustomerCannotBeDeleted'
const CUSTOMER_ASSIGNED_TO_ACCOUNTS_KEY = 'CustomerStillAssignedToAccounts'
const CUSTOMER_ASSIGNED_TO_PROJECTS_KEY = 'CustomerStillAssignedToProjects'

interface ReferenceCountRow {
    CustomerId: string
    count: number | string
}

/**
 * CustomerDeleteGuardHelper
 *
 * Encapsulates business guards that must pass before a customer can be soft-deleted.
 */
export class CustomerDeleteGuardHelper {
    /**
     * BC-linked customers are source-owned by Business Central and must stay restorable/syncable.
     */
    ensureCustomerIsNotLinkedToBc(customer: CustomerModel): void {
        if (!customer.externalKey) {
            return
        }

        throw conflictErrorWithParams(BC_LINKED_CUSTOMER_CANNOT_BE_DELETED_KEY, {
            registrationNumber: customer.registrationNumber,
        })
    }

    /**
     * Fail when the target customer is still assigned to one or more accounts.
     */
    async ensureCustomerIsNotAssignedToAccounts(customerId: string): Promise<void> {
        const count = await DB_PRIMARY.Account.count({
            where: {
                CustomerId: customerId,
            },
        })

        if (count > 0) {
            throw badRequestWithParams(CUSTOMER_ASSIGNED_TO_ACCOUNTS_KEY, {
                count: String(count),
            })
        }
    }

    /**
     * Fail when the target customer is still assigned to one or more projects.
     */
    async ensureCustomerIsNotAssignedToProjects(customerId: string): Promise<void> {
        const count = await DB_PRIMARY.Project.count({
            where: {
                CustomerId: customerId,
            },
        })

        if (count > 0) {
            throw badRequestWithParams(CUSTOMER_ASSIGNED_TO_PROJECTS_KEY, {
                count: String(count),
            })
        }
    }

    /**
     * Fail when any target customer is still assigned to one or more accounts.
     * Uses the first offending customer to build a deterministic error response.
     */
    async ensureCustomersAreNotAssignedToAccounts(customers: CustomerModel[]): Promise<void> {
        const rows = await DB_PRIMARY.Account.findAll({
            where: {
                CustomerId: {
                    [Op.in]: customers.map((customer) => customer.id),
                },
            },
            attributes: [
                'CustomerId',
                [fn('COUNT', col('*')), 'count'],
            ],
            group: ['CustomerId'],
            raw: true,
        }) as unknown as ReferenceCountRow[]

        if (rows.length === 0) {
            return
        }

        const countByCustomerId = new Map(
            rows.map((row) => [row.CustomerId, Number(row.count)])
        )

        const firstBlockingCustomer = customers.find((customer) => countByCustomerId.has(customer.id))
        if (!firstBlockingCustomer) {
            return
        }

        throw badRequestWithParams(CUSTOMER_ASSIGNED_TO_ACCOUNTS_KEY, {
            count: String(countByCustomerId.get(firstBlockingCustomer.id) || 0),
        })
    }

    /**
     * Fail when any target customer is still assigned to one or more projects.
     * Uses the first offending customer to build a deterministic error response.
     */
    async ensureCustomersAreNotAssignedToProjects(customers: CustomerModel[]): Promise<void> {
        const rows = await DB_PRIMARY.Project.findAll({
            where: {
                CustomerId: {
                    [Op.in]: customers.map((customer) => customer.id),
                },
            },
            attributes: [
                'CustomerId',
                [fn('COUNT', col('*')), 'count'],
            ],
            group: ['CustomerId'],
            raw: true,
        }) as unknown as ReferenceCountRow[]

        if (rows.length === 0) {
            return
        }

        const countByCustomerId = new Map(
            rows.map((row) => [row.CustomerId, Number(row.count)])
        )

        const firstBlockingCustomer = customers.find((customer) => countByCustomerId.has(customer.id))
        if (!firstBlockingCustomer) {
            return
        }

        throw badRequestWithParams(CUSTOMER_ASSIGNED_TO_PROJECTS_KEY, {
            count: String(countByCustomerId.get(firstBlockingCustomer.id) || 0),
        })
    }

    /**
     * Bulk variant: fail when any requested customer is BC-linked.
     */
    ensureCustomersAreNotLinkedToBc(customers: CustomerModel[]): void {
        const firstBcLinkedCustomer = customers.find((customer) => Boolean(customer.externalKey))
        if (!firstBcLinkedCustomer) {
            return
        }

        throw conflictErrorWithParams(BC_LINKED_CUSTOMER_CANNOT_BE_DELETED_KEY, {
            registrationNumber: firstBcLinkedCustomer.registrationNumber,
        })
    }
}

export const customerDeleteGuardHelper = new CustomerDeleteGuardHelper()
