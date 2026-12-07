/**
 * Account Integration Tests
 * Tests CRUD operations for Account entity (internal and customer users)
 */
import { describe, it, expect, beforeEach } from 'vitest'
import {
    createAccountUseCase,
    bulkRestoreAccountUseCase,
    bulkSoftDeleteAccountUseCase,
    getAccountUseCase,
    listAccountsUseCase,
    restoreAccountUseCase,
    softDeleteAccountUseCase,
    updateAccountUseCase,
} from '../../../../src/usecases/account'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestProject,
    ROLE_ID,
} from '../../../fixtures'
import { createTestRole } from '../../../fixtures/rbac'
import { cleanTablesAndReseed } from '../../../setup'

const getDb = () => (global as any).DB_PRIMARY
const NON_EXISTENT_ACCOUNT_ID = 'non-existent-id'

async function createCustomerWithProject(projectName = 'Project') {
    const customer = await createTestCustomer()
    const project = await createTestProject(customer.id, {
        name: projectName,
        siteAddress: 'Addr',
    })
    return { customer, project }
}

async function createExternalAccountContext(options: {
    company?: string
    projectName?: string
    projectIds?: string[]
    fullName?: string
} = {}) {
    const customer = await createTestCustomer(options.company ? { company: options.company } : {})
    const project = await createTestProject(customer.id, {
        name: options.projectName || 'Project',
        siteAddress: 'Addr',
    })
    const account = await createTestCustomerAccount(customer.id, {
        fullName: options.fullName,
        ProjectIds: options.projectIds || [project.id],
    })
    return { customer, project, account }
}

describe('Account', () => {
    beforeEach(async () => {
        // Clean account and related tables, reseed sequences
        await cleanTablesAndReseed('tb_project_account', 'tb_account', 'tb_project', 'tb_customer', 'tb_sequence')
    })

    // ============================================
    // CREATE ACCOUNT
    // ============================================
    describe('CreateAccount', () => {
        it('should create internal account (no CustomerId)', async () => {
            const result = await createAccountUseCase.execute({
                email: 'admin@test.com',
                password: 'Password123!',
                confirmPassword: 'Password123!',
                fullName: 'Admin User',
                RoleId: ROLE_ID.ADMIN,
                status: 'ACTIVE',
            })

            expect(result.id).toBeDefined()

            // Verify in database
            const { Account } = getDb()
            const account = await Account.findByPk(result.id)
            expect(account.email).toBe('admin@test.com')
            expect(account.fullName).toBe('Admin User')
            expect(account.RoleId).toBe(ROLE_ID.ADMIN)
            expect(account.CustomerId).toBeNull()
        })

        it('should create customer account with required ProjectIds', async () => {
            const customer = await createTestCustomer()
            const project = await createTestProject(customer.id, {
                name: 'Customer Project',
                siteAddress: 'Test Address',
            })

            const result = await createAccountUseCase.execute({
                email: 'customer@test.com',
                password: 'Password123!',
                confirmPassword: 'Password123!',
                fullName: 'Customer User',
                RoleId: ROLE_ID.CUSTOMER_CREATOR,
                CustomerId: customer.id,
                ProjectIds: [project.id],
                status: 'ACTIVE',
            })

            expect(result.id).toBeDefined()

            // Verify ProjectAccount assignment
            const { ProjectAccount } = getDb()
            const assignments = await ProjectAccount.count({ where: { AccountId: result.id } })
            expect(assignments).toBe(1)
        })

        it('should reject customer account without ProjectIds', async () => {
            const customer = await createTestCustomer()

            await expect(
                createAccountUseCase.execute({
                    email: 'customer@test.com',
                    password: 'Password123!',
                    confirmPassword: 'Password123!',
                    fullName: 'Customer User',
                    RoleId: ROLE_ID.CUSTOMER_CREATOR,
                    CustomerId: customer.id,
                    // ProjectIds intentionally missing
                    status: 'ACTIVE',
                })
            ).rejects.toThrow()
        })

        it('should reject duplicate email', async () => {
            await createTestInternalAccount({ email: 'duplicate@test.com' })

            await expect(
                createAccountUseCase.execute({
                    email: 'duplicate@test.com',
                    password: 'Password123!',
                    confirmPassword: 'Password123!',
                    fullName: 'Another User',
                    RoleId: ROLE_ID.ADMIN,
                    status: 'ACTIVE',
                })
            ).rejects.toThrow()
        })

        it('should reject customer role without CustomerId', async () => {
            await expect(
                createAccountUseCase.execute({
                    email: 'customer@test.com',
                    password: 'Password123!',
                    confirmPassword: 'Password123!',
                    fullName: 'Customer User',
                    RoleId: ROLE_ID.CUSTOMER_CREATOR,
                    // CustomerId intentionally missing
                    status: 'ACTIVE',
                })
            ).rejects.toThrow()
        })
    })

    // ============================================
    // GET ACCOUNT
    // ============================================
    describe('GetAccount', () => {
        it('should get account by id with Role, Customer, and Projects', async () => {
            const { customer, project, account } = await createExternalAccountContext({
                projectName: 'Test Project',
                fullName: 'Test Customer User',
            })

            const result = await getAccountUseCase.execute(account.id)

            // Verify account fields
            expect(result.id).toBe(account.id)
            expect(result.fullName).toBe('Test Customer User')
            expect(result.status).toBe('ACTIVE')

            // Verify Role relation
            expect(result.Role).toBeDefined()
            expect(result.Role!.id).toBe(ROLE_ID.CUSTOMER_CREATOR)
            expect(result.Role!.name).toBeDefined()

            // Verify Customer relation
            expect(result.Customer).toBeDefined()
            expect(result.Customer!.id).toBe(customer.id)
            expect(result.Customer!.company).toBeDefined()

            // Verify Projects relation
            const projects = (result as any).Projects as Array<{ name: string }> | undefined
            expect(projects).toBeDefined()
            expect(Array.isArray(projects)).toBe(true)
            expect(projects!.length).toBe(1)
            expect(projects![0].name).toBe('Test Project')
        })

        it('should get internal account without Customer', async () => {
            const admin = await createTestInternalAccount({ fullName: 'Admin User' })

            const result = await getAccountUseCase.execute(admin.id)

            expect(result.id).toBe(admin.id)
            expect(result.fullName).toBe('Admin User')
            expect(result.Role).toBeDefined()
            expect(result.Customer).toBeNull()
        })

        it('should throw error for non-existent account', async () => {
            await expect(
                getAccountUseCase.execute(NON_EXISTENT_ACCOUNT_ID)
            ).rejects.toThrow()
        })
    })

    // ============================================
    // LIST ACCOUNTS
    // ============================================
    describe('ListAccounts', () => {
        it('should list all accounts with pagination', async () => {
            await createTestInternalAccount({ fullName: 'Admin 1' })
            await createTestInternalAccount({ fullName: 'Admin 2' })

            const result = await listAccountsUseCase.execute({ page: 1, pageSize: 10 })

            expect(result.count).toBe(2)
            expect(result.records.length).toBe(2)
            expect(result.page).toBe(1)
            expect(result.pageSize).toBe(10)
        })

        it('should filter accounts by status', async () => {
            await createTestInternalAccount({ fullName: 'Active Admin', status: 'ACTIVE' })
            await createTestInternalAccount({ fullName: 'Inactive Admin', status: 'INACTIVE' })

            const activeResult = await listAccountsUseCase.execute({ status: 'ACTIVE' })
            expect(activeResult.records.length).toBe(1)
            expect(activeResult.records[0].status).toBe('ACTIVE')

            const inactiveResult = await listAccountsUseCase.execute({ status: 'INACTIVE' })
            expect(inactiveResult.records.length).toBe(1)
            expect(inactiveResult.records[0].status).toBe('INACTIVE')
        })

        it('should filter accounts by RoleId', async () => {
            const customInternalRole = await createTestRole({
                roleType: 'INTERNAL',
            })

            await createTestInternalAccount({ RoleId: ROLE_ID.ADMIN })
            await createTestInternalAccount({ RoleId: customInternalRole.id })

            const result = await listAccountsUseCase.execute({ RoleId: ROLE_ID.ADMIN })
            expect(result.records.length).toBe(1)
            expect(result.records[0].RoleId).toBe(ROLE_ID.ADMIN)
        })

        it('should filter accounts by CustomerId', async () => {
            const customer1 = await createTestCustomer({ company: 'Company A' })
            const customer2 = await createTestCustomer({ company: 'Company B' })

            const project1 = await createTestProject(customer1.id, { name: 'Project A', siteAddress: 'Addr' })
            const project2 = await createTestProject(customer2.id, { name: 'Project B', siteAddress: 'Addr' })

            await createTestCustomerAccount(customer1.id, { ProjectIds: [project1.id] })
            await createTestCustomerAccount(customer2.id, { ProjectIds: [project2.id] })

            const result = await listAccountsUseCase.execute({ CustomerId: customer1.id })
            expect(result.records.length).toBe(1)
            expect(result.records[0].CustomerId).toBe(customer1.id)
        })

        it('should filter accounts by accountType INTERNAL', async () => {
            await createTestInternalAccount({ fullName: 'Internal A', RoleId: ROLE_ID.ADMIN })
            const { customer, project } = await createCustomerWithProject('Customer Project')
            await createTestCustomerAccount(customer.id, { ProjectIds: [project.id] })

            const result = await listAccountsUseCase.execute({ accountType: 'INTERNAL' })

            expect(result.records.length).toBe(1)
            expect(result.records[0].CustomerId).toBeNull()
            expect(result.records[0].RoleId).toBe(ROLE_ID.ADMIN)
        })

        it('should filter accounts by accountType EXTERNAL', async () => {
            await createTestInternalAccount({ fullName: 'Internal A', RoleId: ROLE_ID.ADMIN })
            const { customer, project } = await createCustomerWithProject('Customer Project')
            await createTestCustomerAccount(customer.id, { ProjectIds: [project.id] })

            const result = await listAccountsUseCase.execute({ accountType: 'EXTERNAL' })

            expect(result.records.length).toBe(1)
            expect(result.records[0].CustomerId).toBe(customer.id)
            expect(result.records[0].RoleId).toBe(ROLE_ID.CUSTOMER_CREATOR)
        })

        it('should search accounts by fullName', async () => {
            await createTestInternalAccount({ fullName: 'John Doe' })
            await createTestInternalAccount({ fullName: 'Jane Smith' })

            const result = await listAccountsUseCase.execute({ search: 'John' })
            expect(result.records.length).toBe(1)
            expect(result.records[0].fullName).toBe('John Doe')
        })

        it('should include Projects in list response', async () => {
            const customer = await createTestCustomer()
            const project1 = await createTestProject(customer.id, { name: 'Project Alpha', siteAddress: 'Addr' })
            const project2 = await createTestProject(customer.id, { name: 'Project Beta', siteAddress: 'Addr' })

            await createTestCustomerAccount(customer.id, { ProjectIds: [project1.id, project2.id] })

            const result = await listAccountsUseCase.execute({})
            expect(result.records.length).toBe(1)
            expect(result.records[0].Projects).toBeDefined()
            expect(result.records[0].Projects.length).toBe(2)

            const projectNames = result.records[0].Projects.map((p: any) => p.name)
            expect(projectNames).toContain('Project Alpha')
            expect(projectNames).toContain('Project Beta')
        })
    })

    // ============================================
    // UPDATE ACCOUNT
    // ============================================
    describe('UpdateAccount', () => {
        it('should update account fields', async () => {
            const admin = await createTestInternalAccount({ fullName: 'Original Name' })

            await updateAccountUseCase.execute(admin.id, {
                fullName: 'Updated Name',
                status: 'INACTIVE',
            })

            const { Account } = getDb()
            const updated = await Account.findByPk(admin.id)
            expect(updated.fullName).toBe('Updated Name')
            expect(updated.status).toBe('INACTIVE')
        })

        it('should reject duplicate email when updating', async () => {
            const admin1 = await createTestInternalAccount({ email: 'admin1@test.com' })
            await createTestInternalAccount({ email: 'admin2@test.com' })

            await expect(
                updateAccountUseCase.execute(admin1.id, {
                    email: 'admin2@test.com',
                })
            ).rejects.toThrow()
        })

        it('should require ProjectIds when changing CustomerId', async () => {
            const customer1 = await createTestCustomer({ company: 'Company 1' })
            const customer2 = await createTestCustomer({ company: 'Company 2' })

            const project1 = await createTestProject(customer1.id, { name: 'Project 1', siteAddress: 'Addr' })

            const account = await createTestCustomerAccount(customer1.id, { ProjectIds: [project1.id] })

            // Should fail without ProjectIds
            await expect(
                updateAccountUseCase.execute(account.id, {
                    CustomerId: customer2.id,
                    // ProjectIds missing
                })
            ).rejects.toThrow()
        })

        it('should allow changing CustomerId with new ProjectIds', async () => {
            const customer1 = await createTestCustomer({ company: 'Company 1' })
            const customer2 = await createTestCustomer({ company: 'Company 2' })

            const project1 = await createTestProject(customer1.id, { name: 'Project 1', siteAddress: 'Addr' })
            const project2 = await createTestProject(customer2.id, { name: 'Project 2', siteAddress: 'Addr' })

            const account = await createTestCustomerAccount(customer1.id, { ProjectIds: [project1.id] })

            await updateAccountUseCase.execute(account.id, {
                CustomerId: customer2.id,
                ProjectIds: [project2.id],
            })

            const { Account, ProjectAccount } = getDb()
            const updated = await Account.findByPk(account.id)
            expect(updated.CustomerId).toBe(customer2.id)

            // Verify project assignments replaced
            const assignments = await ProjectAccount.findAll({ where: { AccountId: account.id } })
            expect(assignments.length).toBe(1)
            expect(assignments[0].ProjectId).toBe(project2.id)
        })

        it('should throw error when updating non-existent account', async () => {
            await expect(
                updateAccountUseCase.execute(NON_EXISTENT_ACCOUNT_ID, {
                    fullName: 'Updated Name',
                })
            ).rejects.toThrow()
        })

        it('should reject switching from internal to customer role', async () => {
            const admin = await createTestInternalAccount()
            const customer = await createTestCustomer()

            await expect(
                updateAccountUseCase.execute(admin.id, {
                    RoleId: ROLE_ID.CUSTOMER_CREATOR,
                    CustomerId: customer.id,
                })
            ).rejects.toThrow()
        })

        it('should reject switching from customer to internal role', async () => {
            const { account } = await createExternalAccountContext({
                projectName: 'Project',
            })

            await expect(
                updateAccountUseCase.execute(account.id, {
                    RoleId: ROLE_ID.ADMIN,
                })
            ).rejects.toThrow()
        })

        it('should reject projects from different customer', async () => {
            const customer1 = await createTestCustomer({ company: 'Company 1' })
            const customer2 = await createTestCustomer({ company: 'Company 2' })

            const project1 = await createTestProject(customer1.id, { name: 'Project 1', siteAddress: 'Addr' })
            const project2 = await createTestProject(customer2.id, { name: 'Project 2', siteAddress: 'Addr' })

            const account = await createTestCustomerAccount(customer1.id, { ProjectIds: [project1.id] })

            // Should fail - project2 belongs to customer2, not customer1
            await expect(
                updateAccountUseCase.execute(account.id, {
                    ProjectIds: [project2.id],
                })
            ).rejects.toThrow()
        })

        it('should replace projects when ProjectIds provided', async () => {
            const customer = await createTestCustomer()
            const project1 = await createTestProject(customer.id, { name: 'Project 1', siteAddress: 'Addr' })
            const project2 = await createTestProject(customer.id, { name: 'Project 2', siteAddress: 'Addr' })
            const account = await createTestCustomerAccount(customer.id, { ProjectIds: [project1.id] })

            // Replace with project2
            await updateAccountUseCase.execute(account.id, {
                ProjectIds: [project2.id],
            })

            const { ProjectAccount } = getDb()
            const assignments = await ProjectAccount.findAll({ where: { AccountId: account.id } })
            expect(assignments.length).toBe(1)
            expect(assignments[0].ProjectId).toBe(project2.id)
        })

        it('should not replace projects when ProjectIds not provided', async () => {
            const { project, account } = await createExternalAccountContext({
                projectName: 'Original Project',
            })

            // Update without ProjectIds - should not touch assignments
            await updateAccountUseCase.execute(account.id, {
                fullName: 'Updated Name',
            })

            const { ProjectAccount } = getDb()
            const assignments = await ProjectAccount.findAll({ where: { AccountId: account.id } })
            expect(assignments.length).toBe(1)
            expect(assignments[0].ProjectId).toBe(project.id)
        })
    })

    // ============================================
    // SOFT DELETE / RESTORE ACCOUNT
    // ============================================
    describe('SoftDeleteAccount', () => {
        it('should soft-delete account, mutate email, and hide it from default reads', async () => {
            const actor = await createTestInternalAccount({ email: 'actor-delete@test.com' })
            const target = await createTestInternalAccount({ email: 'target-delete@test.com' })

            await softDeleteAccountUseCase.execute(target.id, actor.id)

            const { Account } = getDb()
            const deleted = await Account.findByPk(target.id, { paranoid: false })

            expect(deleted).toBeDefined()
            expect(deleted.deletedAt).toBeTruthy()
            expect(deleted.email).toContain('__del__')
            expect(deleted.email).not.toBe('target-delete@test.com')

            await expect(getAccountUseCase.execute(target.id)).rejects.toThrow()

            const deletedResult = await getAccountUseCase.execute(target.id, 'deleted')
            expect(deletedResult.id).toBe(target.id)
            expect(deletedResult.deletedAt).toBeTruthy()

            const defaultList = await listAccountsUseCase.execute({})
            expect(defaultList.records.find((record) => record.id === target.id)).toBeUndefined()

            const deletedList = await listAccountsUseCase.execute({ deletedScope: 'deleted' })
            expect(deletedList.records.find((record) => record.id === target.id)).toBeDefined()
        })

        it('should reject self-delete', async () => {
            const account = await createTestInternalAccount({ email: 'self-delete@test.com' })

            await expect(
                softDeleteAccountUseCase.execute(account.id, account.id)
            ).rejects.toThrow()
        })

        it('should reject deleting protected account', async () => {
            const actor = await createTestInternalAccount({ email: 'actor-protected@test.com' })
            const protectedAccount = await createTestInternalAccount({ email: 'admin@gmail.com' })

            await expect(
                softDeleteAccountUseCase.execute(protectedAccount.id, actor.id)
            ).rejects.toThrow()
        })
    })

    describe('RestoreAccount', () => {
        it('should restore a soft-deleted account back to active reads', async () => {
            const actor = await createTestInternalAccount({ email: 'actor-restore@test.com' })
            const target = await createTestInternalAccount({ email: 'target-restore@test.com' })

            await softDeleteAccountUseCase.execute(target.id, actor.id)
            await restoreAccountUseCase.execute(target.id)

            const { Account } = getDb()
            const restored = await Account.findByPk(target.id, { paranoid: false })

            expect(restored).toBeDefined()
            expect(restored.deletedAt).toBeNull()

            const activeResult = await getAccountUseCase.execute(target.id)
            expect(activeResult.id).toBe(target.id)
            expect(activeResult.deletedAt).toBeNull()
        })
    })

    describe('BulkSoftDeleteAccount', () => {
        it('should bulk soft-delete multiple accounts', async () => {
            const actor = await createTestInternalAccount({ email: 'bulk-actor@test.com' })
            const accountA = await createTestInternalAccount({ email: 'bulk-a@test.com' })
            const accountB = await createTestInternalAccount({ email: 'bulk-b@test.com' })

            const result = await bulkSoftDeleteAccountUseCase.execute({
                ids: [accountA.id, accountB.id],
            }, actor.id)

            expect(result.count).toBe(2)

            const { Account } = getDb()
            const rows = await Account.findAll({
                where: { id: [accountA.id, accountB.id] },
                paranoid: false,
            })

            expect(rows).toHaveLength(2)
            rows.forEach((row: any) => {
                expect(row.deletedAt).toBeTruthy()
                expect(row.email).toContain('__del__')
            })
        })

        it('should reject bulk delete when payload contains actor account', async () => {
            const actor = await createTestInternalAccount({ email: 'bulk-self@test.com' })
            const other = await createTestInternalAccount({ email: 'bulk-other@test.com' })

            await expect(
                bulkSoftDeleteAccountUseCase.execute({
                    ids: [actor.id, other.id],
                }, actor.id)
            ).rejects.toThrow()
        })

        it('should reject bulk delete when payload contains protected account', async () => {
            const actor = await createTestInternalAccount({ email: 'bulk-protected-actor@test.com' })
            const protectedAccount = await createTestInternalAccount({ email: 'admin@gmail.com' })
            const other = await createTestInternalAccount({ email: 'bulk-safe@test.com' })

            await expect(
                bulkSoftDeleteAccountUseCase.execute({
                    ids: [protectedAccount.id, other.id],
                }, actor.id)
            ).rejects.toThrow()
        })
    })

    describe('BulkRestoreAccount', () => {
        it('should bulk restore multiple soft-deleted accounts', async () => {
            const actor = await createTestInternalAccount({ email: 'bulk-restore-actor@test.com' })
            const accountA = await createTestInternalAccount({ email: 'restore-a@test.com' })
            const accountB = await createTestInternalAccount({ email: 'restore-b@test.com' })

            await bulkSoftDeleteAccountUseCase.execute({
                ids: [accountA.id, accountB.id],
            }, actor.id)

            const result = await bulkRestoreAccountUseCase.execute({
                ids: [accountA.id, accountB.id],
            })

            expect(result.count).toBe(2)

            const { Account } = getDb()
            const rows = await Account.findAll({
                where: { id: [accountA.id, accountB.id] },
                paranoid: false,
            })

            rows.forEach((row: any) => {
                expect(row.deletedAt).toBeNull()
            })

            const activeList = await listAccountsUseCase.execute({})
            expect(activeList.records.find((record) => record.id === accountA.id)).toBeDefined()
            expect(activeList.records.find((record) => record.id === accountB.id)).toBeDefined()
        })
    })
})
