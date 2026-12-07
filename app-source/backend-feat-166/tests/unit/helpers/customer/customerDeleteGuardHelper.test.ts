import { beforeEach, describe, expect, it, vi } from 'vitest'

import { customerDeleteGuardHelper } from '../../../../src/usecases/customer/helpers/CustomerDeleteGuardHelper'

describe('CustomerDeleteGuardHelper', () => {
    beforeEach(() => {
        ;(global as any).DB_PRIMARY = {
            Account: {
                count: vi.fn(),
                findAll: vi.fn(),
            },
            Project: {
                count: vi.fn(),
                findAll: vi.fn(),
            },
        }
    })

    describe('single reference checks', () => {
        it('should not throw when customer is not assigned to accounts', async () => {
            ;(global as any).DB_PRIMARY.Account.count.mockResolvedValue(0)

            await expect(
                customerDeleteGuardHelper.ensureCustomerIsNotAssignedToAccounts('customer-1')
            ).resolves.toBeUndefined()
        })

        it('should throw with count when customer is assigned to accounts', async () => {
            ;(global as any).DB_PRIMARY.Account.count.mockResolvedValue(3)

            await expect(
                customerDeleteGuardHelper.ensureCustomerIsNotAssignedToAccounts('customer-1')
            ).rejects.toThrow('This customer is still assigned to 3 account(s) and cannot be deleted.')
        })

        it('should not throw when customer is not assigned to projects', async () => {
            ;(global as any).DB_PRIMARY.Project.count.mockResolvedValue(0)

            await expect(
                customerDeleteGuardHelper.ensureCustomerIsNotAssignedToProjects('customer-1')
            ).resolves.toBeUndefined()
        })

        it('should throw with count when customer is assigned to projects', async () => {
            ;(global as any).DB_PRIMARY.Project.count.mockResolvedValue(2)

            await expect(
                customerDeleteGuardHelper.ensureCustomerIsNotAssignedToProjects('customer-1')
            ).rejects.toThrow('This customer is still assigned to 2 project(s) and cannot be deleted.')
        })
    })

    describe('bulk reference checks', () => {
        const customers = [
            { id: 'customer-1' } as any,
            { id: 'customer-2' } as any,
        ]

        it('should not throw when no customers are assigned to accounts', async () => {
            ;(global as any).DB_PRIMARY.Account.findAll.mockResolvedValue([])

            await expect(
                customerDeleteGuardHelper.ensureCustomersAreNotAssignedToAccounts(customers)
            ).resolves.toBeUndefined()
        })

        it('should throw with first blocking customer account count', async () => {
            ;(global as any).DB_PRIMARY.Account.findAll.mockResolvedValue([
                { CustomerId: 'customer-2', count: '5' },
                { CustomerId: 'customer-1', count: '2' },
            ])

            await expect(
                customerDeleteGuardHelper.ensureCustomersAreNotAssignedToAccounts(customers)
            ).rejects.toThrow('This customer is still assigned to 2 account(s) and cannot be deleted.')
        })

        it('should not throw when no customers are assigned to projects', async () => {
            ;(global as any).DB_PRIMARY.Project.findAll.mockResolvedValue([])

            await expect(
                customerDeleteGuardHelper.ensureCustomersAreNotAssignedToProjects(customers)
            ).resolves.toBeUndefined()
        })

        it('should throw with first blocking customer project count', async () => {
            ;(global as any).DB_PRIMARY.Project.findAll.mockResolvedValue([
                { CustomerId: 'customer-2', count: '7' },
                { CustomerId: 'customer-1', count: '4' },
            ])

            await expect(
                customerDeleteGuardHelper.ensureCustomersAreNotAssignedToProjects(customers)
            ).rejects.toThrow('This customer is still assigned to 4 project(s) and cannot be deleted.')
        })
    })
})
