/**
 * Customer Integration Tests
 * Tests CRUD operations for Customer entity
 */
import { describe, it, expect, beforeEach } from 'vitest'
import {
    bulkRestoreCustomerUseCase,
    bulkSoftDeleteCustomerUseCase,
    createCustomerUseCase,
    getCustomerUseCase,
    listCustomersUseCase,
    restoreCustomerUseCase,
    softDeleteCustomerUseCase,
    updateCustomerUseCase,
} from '../../../../src/usecases/customer'
import { createTestCustomerAccount, createTestProject } from '../../../fixtures'
import { cleanTablesAndReseed } from '../../../setup'

describe('Customer', () => {
    beforeEach(async () => {
        // Clean customer and related tables, reseed sequences
        await cleanTablesAndReseed(
            'tb_project_bso_line_product',
            'tb_project_allowed_product',
            'tb_project_account',
            'tb_account',
            'tb_project',
            'tb_bc_blanket_sales_order_lines',
            'tb_bc_blanket_sales_orders',
            'tb_item',
            'tb_customer',
            'tb_product_master',
            'tb_upload',
            'tb_sequence'
        )
    })

    let seedCounter = 0
    const seedCustomer = (overrides: Partial<{
        registrationNumber: string
        company: string
        name: string
        email: string
        status: 'ACTIVE' | 'INACTIVE'
        phone: string
        postalCode: string
        fullAddress: string
        otherDetails: string
    }> = {}) => {
        seedCounter++
        return createCustomerUseCase.execute({
            registrationNumber: `SEED-${String(seedCounter).padStart(4, '0')}`,
            company: 'Default Company',
            name: 'Default Contact',
            email: 'default@company.com',
            status: 'ACTIVE',
            ...overrides,
        })
    }

    // ============================================
    // CREATE CUSTOMER
    // ============================================
    describe('CreateCustomer', () => {
        it('should create a new customer with manual registrationNumber', async () => {
            const result = await createCustomerUseCase.execute({
                registrationNumber: 'CUST-MANUAL-001',
                company: 'Test Company Inc',
                name: 'John Doe',
                email: 'john@testcompany.com',
                status: 'ACTIVE',
            })

            expect(result.id).toBeDefined()
            expect(result.registrationNumber).toBe('CUST-MANUAL-001')

            // Verify in database
            const { Customer } = (global as any).DB_PRIMARY
            const customer = await Customer.findByPk(result.id)
            expect(customer).toBeDefined()
            expect(customer.company).toBe('Test Company Inc')
            expect(customer.name).toBe('John Doe')
            expect(customer.email).toBe('john@testcompany.com')
            expect(customer.status).toBe('ACTIVE')
            expect(customer.registrationNumber).toBe('CUST-MANUAL-001')
        })

        it('should reject duplicate company name', async () => {
            await seedCustomer({
                registrationNumber: 'REG-DUP-001',
                company: 'Unique Company',
                name: 'Contact 1',
                email: 'contact1@unique.com',
            })

            await expect(
                seedCustomer({
                    registrationNumber: 'REG-DUP-002',
                    company: 'Unique Company', // Duplicate
                    name: 'Contact 2',
                    email: 'contact2@unique.com',
                })
            ).rejects.toThrow()
        })

        it('should create customer with optional fields', async () => {
            const result = await createCustomerUseCase.execute({
                registrationNumber: 'CUST-FULL-001',
                company: 'Full Data Company',
                name: 'Jane Smith',
                email: 'jane@fulldata.com',
                status: 'ACTIVE',
                phone: '081234567890',
                postalCode: '12345',
                fullAddress: 'Jl. Test No. 123',
                otherDetails: 'VIP Customer',
            })

            const { Customer } = (global as any).DB_PRIMARY
            const customer = await Customer.findByPk(result.id)
            expect(customer.phone).toBe('081234567890')
            expect(customer.postalCode).toBe('12345')
            expect(customer.fullAddress).toBe('Jl. Test No. 123')
            expect(customer.otherDetails).toBe('VIP Customer')
        })
    })

    // ============================================
    // GET CUSTOMER
    // ============================================
    describe('GetCustomer', () => {
        it('should get customer by id with projects relation', async () => {
            const created = await seedCustomer({
                registrationNumber: 'REG-GET-001',
                company: 'Get Test Company',
                name: 'Test Contact',
                email: 'test@gettest.com',
            })

            // Create projects for this customer
            await createTestProject(created.id, {
                code: 'PRJ-GET-001',
                name: 'Project Alpha',
                siteAddress: 'Address 1',
                status: 'ACTIVE',
            })

            await createTestProject(created.id, {
                code: 'PRJ-GET-002',
                name: 'Project Beta',
                siteAddress: 'Address 2',
                status: 'INACTIVE',
            })

            const result = await getCustomerUseCase.execute(created.id)

            // Verify customer fields
            expect(result.id).toBe(created.id)
            expect(result.company).toBe('Get Test Company')
            expect(result.name).toBe('Test Contact')
            expect(result.email).toBe('test@gettest.com')
            expect(result.registrationNumber).toBe(created.registrationNumber)

            // Verify Projects relation
            expect(result.Projects).toBeDefined()
            expect(Array.isArray(result.Projects)).toBe(true)
            expect(result.Projects!.length).toBe(2)

            // Verify project fields
            const projectNames = result.Projects!.map((p: any) => p.name)
            expect(projectNames).toContain('Project Alpha')
            expect(projectNames).toContain('Project Beta')

            // Verify each project has required list/detail fields.
            result.Projects!.forEach((project: any) => {
                expect(project.id).toBeDefined()
                expect(project.name).toBeDefined()
                expect(project.code).toBeDefined()
                expect(project.status).toBeDefined()
                expect(project.bsoStatus).toBeDefined()
            })
        })

        it('should throw error for non-existent customer', async () => {
            await expect(
                getCustomerUseCase.execute('non-existent-id')
            ).rejects.toThrow()
        })
    })

    // ============================================
    // LIST CUSTOMERS
    // ============================================
    describe('ListCustomers', () => {
        it('should list all customers with pagination', async () => {
            // Create multiple customers
            const bcLinkedCustomer = await seedCustomer({
                registrationNumber: 'BC-LIST-001',
                company: 'Company A',
                name: 'Contact A',
                email: 'a@company.com',
            })
            await seedCustomer({
                company: 'Company B',
                name: 'Contact B',
                email: 'b@company.com',
            })

            const { Customer } = (global as any).DB_PRIMARY
            await Customer.update(
                { externalKey: 'BC:CUSTOMER:BC-LIST-001' },
                { where: { id: bcLinkedCustomer.id } }
            )

            const result = await listCustomersUseCase.execute({ page: 1, pageSize: 10 })

            expect(result.count).toBe(2)
            expect(result.records.length).toBe(2)
            expect(result.page).toBe(1)
            expect(result.pageSize).toBe(10)
            expect(result.pageNum).toBe(1)

            // Verify fields
            const companies = result.records.map((c: any) => c.company)
            expect(companies).toContain('Company A')
            expect(companies).toContain('Company B')

            const companyA = result.records.find((c: any) => c.company === 'Company A')
            expect(companyA.externalKey).toBe('BC:CUSTOMER:BC-LIST-001')
        })

        it('should filter customers by status', async () => {
            await seedCustomer({
                company: 'Active Company',
                name: 'Active Contact',
                email: 'active@test.com',
                status: 'ACTIVE',
            })
            await seedCustomer({
                company: 'Inactive Company',
                name: 'Inactive Contact',
                email: 'inactive@test.com',
                status: 'INACTIVE',
            })

            const activeResult = await listCustomersUseCase.execute({ status: 'ACTIVE' })
            expect(activeResult.records.length).toBe(1)
            expect(activeResult.records[0].status).toBe('ACTIVE')
            expect(activeResult.records[0].company).toBe('Active Company')

            const inactiveResult = await listCustomersUseCase.execute({ status: 'INACTIVE' })
            expect(inactiveResult.records.length).toBe(1)
            expect(inactiveResult.records[0].status).toBe('INACTIVE')
            expect(inactiveResult.records[0].company).toBe('Inactive Company')
        })

        it('should filter customers by search (company name)', async () => {
            await seedCustomer({
                company: 'Alpha Corporation',
                name: 'Contact Alpha',
                email: 'alpha@corp.com',
            })
            await seedCustomer({
                company: 'Beta Industries',
                name: 'Contact Beta',
                email: 'beta@ind.com',
            })

            const result = await listCustomersUseCase.execute({ search: 'Alpha' })
            expect(result.records.length).toBe(1)
            expect(result.records[0].company).toBe('Alpha Corporation')
        })
    })

    // ============================================
    // UPDATE CUSTOMER
    // ============================================
    describe('UpdateCustomer', () => {
        it('should update customer otherDetails', async () => {
            const created = await seedCustomer({
                company: 'Original Company',
                name: 'Original Contact',
                email: 'original@test.com',
                otherDetails: 'Original note',
            })

            await updateCustomerUseCase.execute(created.id, {
                otherDetails: 'Updated customer note',
            })

            const { Customer } = (global as any).DB_PRIMARY
            const updated = await Customer.findByPk(created.id)
            expect(updated.company).toBe('Original Company')
            expect(updated.name).toBe('Original Contact')
            expect(updated.email).toBe('original@test.com')
            expect(updated.otherDetails).toBe('Updated customer note')
        })

        it('should reject customer registrationNumber update', async () => {
            const created = await seedCustomer({
                registrationNumber: 'REG-OLD-001',
                company: 'RegNum Test Co',
                name: 'Contact',
                email: 'regnum@test.com',
            })

            await expect(
                updateCustomerUseCase.execute(created.id, {
                    registrationNumber: 'REG-NEW-001',
                })
            ).rejects.toThrow()

            const { Customer } = (global as any).DB_PRIMARY
            const updated = await Customer.findByPk(created.id)
            expect(updated.registrationNumber).toBe('REG-OLD-001')
        })

        it('should reject BC-owned field update for BC-linked customer', async () => {
            const created = await seedCustomer({
                registrationNumber: 'BC-LOCK-001',
                company: 'BC Locked Company',
                name: 'BC Contact',
                email: 'bc-locked@test.com',
            })

            const { Customer } = (global as any).DB_PRIMARY
            await Customer.update(
                { externalKey: 'BC:CUSTOMER:BC-LOCK-001' },
                { where: { id: created.id } }
            )

            await expect(
                updateCustomerUseCase.execute(created.id, {
                    registrationNumber: 'BC-LOCK-NEW',
                    businessRegistrationNumber: 'BRN-001',
                    company: 'Blocked Company',
                })
            ).rejects.toThrow()

            const unchanged = await Customer.findByPk(created.id)
            expect(unchanged.registrationNumber).toBe('BC-LOCK-001')
            expect(unchanged.company).toBe('BC Locked Company')
        })

        it('should allow status and otherDetails update for BC-linked customer', async () => {
            const created = await seedCustomer({
                registrationNumber: 'BC-FIELDS-001',
                company: 'BC Fields Company',
                name: 'BC Fields Contact',
                email: 'bc-fields@test.com',
                otherDetails: 'Original BC note',
            })

            const { Customer } = (global as any).DB_PRIMARY
            await Customer.update(
                { externalKey: 'BC:CUSTOMER:BC-FIELDS-001' },
                { where: { id: created.id } }
            )

            await updateCustomerUseCase.execute(created.id, {
                otherDetails: 'Updated BC note',
                status: 'INACTIVE',
            })

            const updated = await Customer.findByPk(created.id)
            expect(updated.registrationNumber).toBe('BC-FIELDS-001')
            expect(updated.company).toBe('BC Fields Company')
            expect(updated.name).toBe('BC Fields Contact')
            expect(updated.email).toBe('bc-fields@test.com')
            expect(updated.otherDetails).toBe('Updated BC note')
            expect(updated.status).toBe('INACTIVE')
        })

        it('should reject duplicate company name when updating', async () => {
            const customer1 = await seedCustomer({
                company: 'Company One',
                name: 'Contact 1',
                email: 'one@test.com',
            })

            await seedCustomer({
                company: 'Company Two',
                name: 'Contact 2',
                email: 'two@test.com',
            })

            await expect(
                updateCustomerUseCase.execute(customer1.id, {
                    company: 'Company Two', // Duplicate
                })
            ).rejects.toThrow()
        })

        it('should throw error when updating non-existent customer', async () => {
            await expect(
                updateCustomerUseCase.execute('non-existent-id', {
                    company: 'Updated Company',
                })
            ).rejects.toThrow()
        })
    })

    // ============================================
    // SOFT DELETE / RESTORE CUSTOMER
    // ============================================
    describe('SoftDeleteCustomer', () => {
        it('should soft-delete customer, mutate unique fields, and hide it from default reads', async () => {
            const created = await seedCustomer({
                registrationNumber: 'REG-DEL-001',
                company: 'Delete Me Company',
                name: 'Delete Contact',
                email: 'delete-me@test.com',
            })

            await softDeleteCustomerUseCase.execute(created.id)

            const { Customer } = (global as any).DB_PRIMARY
            const deleted = await Customer.findByPk(created.id, { paranoid: false })

            expect(deleted).toBeDefined()
            expect(deleted.deletedAt).toBeTruthy()
            expect(deleted.company).toContain('__del__')
            expect(deleted.registrationNumber).toContain('__del__')

            await expect(getCustomerUseCase.execute(created.id)).rejects.toThrow()

            const deletedResult = await getCustomerUseCase.execute(created.id, 'deleted')
            expect(deletedResult.id).toBe(created.id)
            expect(deletedResult.deletedAt).toBeTruthy()

            const defaultList = await listCustomersUseCase.execute({})
            expect(defaultList.records.find((record: any) => record.id === created.id)).toBeUndefined()

            const deletedList = await listCustomersUseCase.execute({ deletedScope: 'deleted' })
            expect(deletedList.records.find((record: any) => record.id === created.id)).toBeDefined()
        })

        it('should reject deleting customer that is assigned to account', async () => {
            const customer = await seedCustomer({
                registrationNumber: 'REG-ACC-001',
                company: 'Assigned Account Company',
                email: 'assigned-account@test.com',
            })
            const project = await createTestProject(customer.id, { name: 'Assigned Project' })
            await createTestCustomerAccount(customer.id, { ProjectIds: [project.id] })

            await expect(
                softDeleteCustomerUseCase.execute(customer.id)
            ).rejects.toThrow()
        })

        it('should reject deleting customer that is assigned to project', async () => {
            const customer = await seedCustomer({
                registrationNumber: 'REG-PRJ-001',
                company: 'Assigned Project Company',
                email: 'assigned-project@test.com',
            })
            await createTestProject(customer.id, { name: 'Customer Project' })

            await expect(
                softDeleteCustomerUseCase.execute(customer.id)
            ).rejects.toThrow()
        })
    })

    describe('RestoreCustomer', () => {
        it('should restore soft-deleted customer', async () => {
            const created = await seedCustomer({
                registrationNumber: 'REG-RESTORE-001',
                company: 'Restore Customer Company',
                email: 'restore-customer@test.com',
            })

            await softDeleteCustomerUseCase.execute(created.id)
            await restoreCustomerUseCase.execute(created.id)

            const result = await getCustomerUseCase.execute(created.id)
            expect(result.id).toBe(created.id)
            expect(result.deletedAt).toBeNull()
        })
    })

    describe('BulkSoftDeleteCustomer', () => {
        it('should bulk soft-delete multiple customers', async () => {
            const customerA = await seedCustomer({
                registrationNumber: 'REG-BULK-A',
                company: 'Bulk Customer A',
                email: 'bulk-a@test.com',
            })
            const customerB = await seedCustomer({
                registrationNumber: 'REG-BULK-B',
                company: 'Bulk Customer B',
                email: 'bulk-b@test.com',
            })

            const result = await bulkSoftDeleteCustomerUseCase.execute({
                ids: [customerA.id, customerB.id],
            })

            expect(result.count).toBe(2)

            const { Customer } = (global as any).DB_PRIMARY
            const rows = await Customer.findAll({
                where: { id: [customerA.id, customerB.id] },
                paranoid: false,
            })

            rows.forEach((row: any) => {
                expect(row.deletedAt).toBeTruthy()
                expect(row.company).toContain('__del__')
                expect(row.registrationNumber).toContain('__del__')
            })
        })

        it('should reject bulk delete when payload contains customer assigned to account', async () => {
            const customerA = await seedCustomer({
                registrationNumber: 'REG-BLK-ACC',
                company: 'Bulk Account Blocker',
                email: 'bulk-account-blocker@test.com',
            })
            const customerB = await seedCustomer({
                registrationNumber: 'REG-BLK-OK',
                company: 'Bulk Safe Customer',
                email: 'bulk-safe@test.com',
            })
            const project = await createTestProject(customerA.id, { name: 'Bulk Account Project' })
            await createTestCustomerAccount(customerA.id, { ProjectIds: [project.id] })

            await expect(
                bulkSoftDeleteCustomerUseCase.execute({
                    ids: [customerA.id, customerB.id],
                })
            ).rejects.toThrow()
        })

        it('should reject bulk delete when payload contains customer assigned to project', async () => {
            const customerA = await seedCustomer({
                registrationNumber: 'REG-BLK-PRJ',
                company: 'Bulk Project Blocker',
                email: 'bulk-project-blocker@test.com',
            })
            const customerB = await seedCustomer({
                registrationNumber: 'REG-BLK-OK2',
                company: 'Bulk Safe Customer 2',
                email: 'bulk-safe-2@test.com',
            })
            await createTestProject(customerA.id, { name: 'Blocking Project' })

            await expect(
                bulkSoftDeleteCustomerUseCase.execute({
                    ids: [customerA.id, customerB.id],
                })
            ).rejects.toThrow()
        })
    })

    describe('BulkRestoreCustomer', () => {
        it('should bulk restore multiple soft-deleted customers', async () => {
            const customerA = await seedCustomer({
                registrationNumber: 'REG-RSTR-A',
                company: 'Restore Customer A',
                email: 'restore-a@test.com',
            })
            const customerB = await seedCustomer({
                registrationNumber: 'REG-RSTR-B',
                company: 'Restore Customer B',
                email: 'restore-b@test.com',
            })

            await bulkSoftDeleteCustomerUseCase.execute({
                ids: [customerA.id, customerB.id],
            })

            const result = await bulkRestoreCustomerUseCase.execute({
                ids: [customerA.id, customerB.id],
            })

            expect(result.count).toBe(2)

            const activeList = await listCustomersUseCase.execute({})
            expect(activeList.records.find((record: any) => record.id === customerA.id)).toBeDefined()
            expect(activeList.records.find((record: any) => record.id === customerB.id)).toBeDefined()
        })
    })
})
