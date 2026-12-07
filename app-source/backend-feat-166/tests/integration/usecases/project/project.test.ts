/**
 * Project Integration Tests
 * Tests CRUD operations for Project entity
 */
import { describe, it, expect, beforeEach } from 'vitest'
import ProjectController from '../../../../src/controllers/api/ProjectController'
import {
    bulkRestoreProjectUseCase,
    bulkSoftDeleteProjectUseCase,
    createProjectUseCase,
    listProjectsUseCase,
    getProjectUseCase,
    restoreProjectUseCase,
    softDeleteProjectUseCase,
    updateProjectUseCase,
    assignAccountsToProjectUseCase,
    unassignAccountsFromProjectUseCase,
} from '../../../../src/usecases/project'
import { cleanTablesAndReseed } from '../../../setup'
import {
    assignProductsToProject,
    enableSelfCollectionForProjectProducts,
    createTestAccessoryProduct,
    createTestCustomer,
    createTestCustomerAccount,
    createTestOrder,
    createTestPanelProduct,
    createTestProject,
    createTestTruck,
} from '../../../fixtures'

async function createProjectFixture(input: any) {
    return createTestProject(input.CustomerId, {
        code: input.code,
        name: input.name,
        siteAddress: input.siteAddress,
        status: input.status,
        externalKey: input.externalKey,
        BcBlanketSalesOrderId: input.BcBlanketSalesOrderId,
    })
}

async function updateProjectWithCurrentBso(id: string, input: any) {
    return updateProjectUseCase.execute(id, input)
}

async function softDeleteProjectFixture(id: string) {
    const { Project } = (global as any).DB_PRIMARY
    await Project.destroy({ where: { id } })
}

describe('Project', () => {
    beforeEach(async () => {
        // Clean project and related tables, reseed sequences
        await cleanTablesAndReseed(
            'tb_order_item',
            'tb_order',
            'tb_project_bso_line_product',
            'tb_project_allowed_product',
            'tb_project_account',
            'tb_account',
            'tb_project',
            'tb_bc_blanket_sales_order_lines',
            'tb_bc_blanket_sales_orders',
            'tb_item',
            'tb_customer',
            'tb_truck',
            'tb_product_master',
            'tb_upload',
            'tb_sequence'
        )
    })

    // ============================================
    // CREATE
    // ============================================
    describe('CreateProject', () => {
        it('should reject manual project create while BC-managed Project lifecycle is enabled', async () => {
            const controller = new ProjectController()

            await expect(controller.handleCreate({} as any, {} as any)).rejects.toMatchObject({
                num: 503,
                message: 'Project manual create/delete is temporarily unavailable because projects are managed from Business Central.',
            })
        })

        // Temporarily skipped because Project lifecycle is BC-managed and manual create currently returns 503.
        describe.skip('Legacy manual create behavior', () => {
            it('should create a new project with manual code', async () => {
                const customer = await createTestCustomer({ company: 'Test Corp' })

                const result = await createProjectUseCase.execute({
                    code: 'PRJ-MANUAL-001',
                    name: 'Test Project',
                    CustomerId: customer.id,
                    siteAddress: '123 Test Street',
                    status: 'ACTIVE',
                })

                expect(result.id).toBeDefined()
                expect(result.code).toBe('PRJ-MANUAL-001')
            })

            it('should reject if customer not found', async () => {
                await expect(createProjectUseCase.execute({
                    code: 'PRJ-NOTFOUND-001',
                    name: 'Test Project',
                    CustomerId: 'non-existent-customer-id',
                    siteAddress: '123 Test Street',
                    status: 'ACTIVE',
                })).rejects.toThrow()
            })
        })
    })

    // ============================================
    // GET
    // ============================================
    describe('GetProject', () => {
        it('should get project by id with customer and accountCount', async () => {
            const customer = await createTestCustomer({ company: 'Test Corp' })
            const created = await createProjectFixture({
                code: 'PRJ-GETTEST-01',
                name: 'Get Test Project',
                CustomerId: customer.id,
                siteAddress: 'Test Address',
                status: 'ACTIVE',
            })

            const result = await getProjectUseCase.execute(created.id)

            // console.log('=== GET PROJECT RESPONSE ===')
            // console.log(JSON.stringify(result, null, 2))

            // Basic fields
            expect(result.id).toBe(created.id)
            expect(result.name).toBe('Get Test Project')
            expect(result.code).toBe(created.code)
            expect(result.siteAddress).toBe('Test Address')
            expect(result.status).toBe('ACTIVE')

            // Customer relation (id, company, registrationNumber, name)
            expect(result.Customer).toBeDefined()
            expect(result.Customer!.id).toBe(customer.id)
            expect(result.Customer!.company).toContain('Test Corp')
            expect(result.Customer!.registrationNumber).toBeDefined()
            expect(result.Customer!.name).toBeDefined()

            // Accounts array (empty initially)
            expect(result.Accounts).toBeDefined()
            expect(Array.isArray(result.Accounts)).toBe(true)

            // accountCount & allowedProductCount
            expect(result.accountCount).toBe(0)
            expect(result.allowedProductCount).toBe(1)
            expect(result.selfCollectionMode).toBe('NONE')
        })

        it('should return derived selfCollectionMode for project detail', async () => {
            const customer = await createTestCustomer({ company: 'Self Collection Corp' })
            const project = await createProjectFixture({
                code: 'PRJ-SCMODE-01',
                name: 'Self Collection Project',
                CustomerId: customer.id,
                siteAddress: 'Self Collection Address',
                status: 'ACTIVE',
            })
            const panel = await createTestPanelProduct({ thicknessMm: 108 })
            const accessory = await createTestAccessoryProduct()

            await assignProductsToProject(project.id, [panel.id, accessory.id])
            await enableSelfCollectionForProjectProducts(project.id, [panel.id, accessory.id])

            const result = await getProjectUseCase.execute(project.id)

            expect(result.selfCollectionMode).toBe('BOTH')
        })

        it('should return accounts and correct accountCount', async () => {
            const customer = await createTestCustomer()
            const project = await createProjectFixture({
                code: 'PRJ-ACCT-001',
                name: 'Project With Accounts',
                CustomerId: customer.id,
                siteAddress: 'Test Address',
                status: 'ACTIVE',
            })

            // Create accounts using fixture
            await createTestCustomerAccount(customer.id, { fullName: 'User One', ProjectIds: [project.id] })
            await createTestCustomerAccount(customer.id, { fullName: 'User Two', ProjectIds: [project.id] })

            const result = await getProjectUseCase.execute(project.id)
            // console.log('=== GET PROJECT RESPONSE - 2 ===')
            // console.log(JSON.stringify(result, null, 2))

            // Check accountCount
            expect(result.accountCount).toBe(2)
            expect(result.allowedProductCount).toBe(1)

            // Check Accounts array
            expect(result.Accounts).toBeDefined()
            expect(result.Accounts!.length).toBe(2)

            // Check account fields
            const accountNames = result.Accounts!.map((a: any) => a.fullName)
            expect(accountNames).toContain('User One')
            expect(accountNames).toContain('User Two')

            // Verify each account has required fields: id, fullName, email, status
            result.Accounts!.forEach((account: any) => {
                expect(account.id).toBeDefined()
                expect(account.fullName).toBeDefined()
                expect(account.email).toBeDefined()
                expect(account.status).toBeDefined()
            })
        })

        it('should throw error for non-existent project', async () => {
            await expect(
                getProjectUseCase.execute('non-existent-id')
            ).rejects.toThrow()
        })
    })

    // ============================================
    // LIST
    // ============================================
    describe('ListProjects', () => {
        it('should list all projects with response fields', async () => {
            const customer = await createTestCustomer({ company: 'List Corp' })
            await createProjectFixture({
                code: 'PRJ-LIST-001',
                name: 'Project A',
                CustomerId: customer.id,
                siteAddress: 'Address A',
                status: 'ACTIVE',
            })

            const result = await listProjectsUseCase.execute({})

            // console.log('=== LIST PROJECTS RESPONSE ===')
            // console.log(JSON.stringify(result, null, 2))

            expect(result.records.length).toBe(1)

            // Check response fields
            const project = result.records[0]
            expect(project.id).toBeDefined()
            expect(project.code).toBeDefined()
            expect(project.name).toBe('Project A')
            expect(project.Customer).toBeDefined()
            expect(project.Customer.company).toContain('List Corp')
            expect(project.Customer.registrationNumber).toBeDefined()
            expect(project.Customer.name).toBeDefined()
            expect(project.accountCount).toBe(0)
            expect(project.allowedProductCount).toBe(1)
        })

        it('should filter projects by status', async () => {
            const customer = await createTestCustomer()
            await createProjectFixture({
                code: 'PRJ-FILT-001',
                name: 'Active Project',
                CustomerId: customer.id,
                siteAddress: 'Addr',
                status: 'ACTIVE',
            })
            await createProjectFixture({
                code: 'PRJ-FILT-002',
                name: 'Inactive Project',
                CustomerId: customer.id,
                siteAddress: 'Addr',
                status: 'INACTIVE',
            })

            // Filter ACTIVE
            const activeResult = await listProjectsUseCase.execute({ status: 'ACTIVE' })
            expect(activeResult.records.length).toBe(1)
            expect(activeResult.records[0].status).toBe('ACTIVE')
            expect(activeResult.records[0].name).toBe('Active Project')

            // Filter INACTIVE
            const inactiveResult = await listProjectsUseCase.execute({ status: 'INACTIVE' })
            expect(inactiveResult.records.length).toBe(1)
            expect(inactiveResult.records[0].status).toBe('INACTIVE')
            expect(inactiveResult.records[0].name).toBe('Inactive Project')
        })

        it('should filter projects by search (name)', async () => {
            const customer = await createTestCustomer()
            await createProjectFixture({
                code: 'PRJ-SRCH-001',
                name: 'Alpha Project',
                CustomerId: customer.id,
                siteAddress: 'Address A',
                status: 'ACTIVE',
            })
            await createProjectFixture({
                code: 'PRJ-SRCH-002',
                name: 'Beta Project',
                CustomerId: customer.id,
                siteAddress: 'Address B',
                status: 'ACTIVE',
            })

            const result = await listProjectsUseCase.execute({ search: 'Alpha' })

            expect(result.records.length).toBe(1)
            expect(result.records[0].name).toBe('Alpha Project')
        })

        it('should filter projects by CustomerId', async () => {
            const customer1 = await createTestCustomer({ company: 'Company A' })
            const customer2 = await createTestCustomer({ company: 'Company B' })

            await createProjectFixture({
                code: 'PRJ-CID-001',
                name: 'Project for Customer 1',
                CustomerId: customer1.id,
                siteAddress: 'Address',
                status: 'ACTIVE',
            })
            await createProjectFixture({
                code: 'PRJ-CID-002',
                name: 'Project for Customer 2',
                CustomerId: customer2.id,
                siteAddress: 'Address',
                status: 'ACTIVE',
            })

            const result = await listProjectsUseCase.execute({ CustomerId: customer1.id })

            expect(result.records.length).toBe(1)
            expect(result.records[0].name).toBe('Project for Customer 1')
        })

        it('should include correct accountCount for each project', async () => {
            const customer = await createTestCustomer()
            const project = await createProjectFixture({
                code: 'PRJ-USRCNT-01',
                name: 'Project With Users',
                CustomerId: customer.id,
                siteAddress: 'Address',
                status: 'ACTIVE',
            })

            await createTestCustomerAccount(customer.id, {
                fullName: 'Test User',
                ProjectIds: [project.id],
            })

            const result = await listProjectsUseCase.execute({})

            expect(result.records[0].accountCount).toBe(1)
        })
    })

    // ============================================
    // UPDATE
    // ============================================
    describe('UpdateProject', () => {
        it('should update local-owned project fields only', async () => {
            const customer = await createTestCustomer()
            const created = await createProjectFixture({
                code: 'PRJ-UPDT-001',
                name: 'Original Name',
                CustomerId: customer.id,
                siteAddress: 'Original Address',
                status: 'ACTIVE',
            })

            await updateProjectWithCurrentBso(created.id, {
                siteAddress: 'Updated Address',
                postalCode: '12345',
                notes: 'Updated local notes',
                status: 'ACTIVE',
            })

            const { Project } = (global as any).DB_PRIMARY
            const updated = await Project.findByPk(created.id)
            expect(updated.name).toBe('Original Name')
            expect(updated.siteAddress).toBe('Updated Address')
            expect(updated.postalCode).toBe('12345')
            expect(updated.notes).toBe('Updated local notes')
        })

        // Temporarily skipped because Project identity is BC-managed; update now accepts only local-owned fields.
        it.skip('should update project code', async () => {
            const customer = await createTestCustomer()
            const created = await createProjectFixture({
                code: 'PRJ-OLD-001',
                name: 'Code Update Test',
                CustomerId: customer.id,
                siteAddress: 'Test Address',
                status: 'ACTIVE',
            })

            await updateProjectWithCurrentBso(created.id, {
                code: 'PRJ-NEW-001',
                name: 'Code Update Test',
                siteAddress: 'Test Address',
                status: 'ACTIVE',
            })

            const { Project } = (global as any).DB_PRIMARY
            const updated = await Project.findByPk(created.id)
            expect(updated.code).toBe('PRJ-NEW-001')
        })

        // Temporarily skipped because Project identity is BC-managed; update now accepts only local-owned fields.
        it.skip('should allow project code update before project has orders', async () => {
            const customer = await createTestCustomer()
            const created = await createProjectFixture({
                code: 'PRJ-FREE-001',
                name: 'Free Code Update',
                CustomerId: customer.id,
                siteAddress: 'Test Address',
                status: 'ACTIVE',
            })

            await updateProjectWithCurrentBso(created.id, {
                code: 'PRJ-FREE-002',
                name: 'Free Code Update',
                siteAddress: 'Test Address',
                status: 'ACTIVE',
            })

            const { Project } = (global as any).DB_PRIMARY
            const updated = await Project.findByPk(created.id)
            expect(updated.code).toBe('PRJ-FREE-002')
        })

        // Temporarily skipped because Project identity is BC-managed; update now accepts only local-owned fields.
        it.skip('should reject project code update after project has orders', async () => {
            const customer = await createTestCustomer()
            const project = await createProjectFixture({
                code: 'PRJ-LOCK-001',
                name: 'Locked Code Project',
                CustomerId: customer.id,
                siteAddress: 'Test Address',
                status: 'ACTIVE',
            })

            const account = await createTestCustomerAccount(customer.id, {
                fullName: 'Order Creator',
                ProjectIds: [project.id],
            })
            const truck = await createTestTruck()
            const panel = await createTestPanelProduct()
            await assignProductsToProject(project.id, [panel.id])
            await createTestOrder({
                projectId: project.id,
                accountId: account.id,
                truckId: truck.id,
                panelProductId: panel.id,
            })

            await expect(
                updateProjectWithCurrentBso(project.id, {
                    code: 'PRJ-LOCK-002',
                    name: 'Locked Code Project',
                    siteAddress: 'Test Address',
                    status: 'ACTIVE',
                })
            ).rejects.toThrow('Project code cannot be changed after the project has orders')
        })

        it('should throw error when updating non-existent project', async () => {
            await expect(
                updateProjectWithCurrentBso('non-existent-id', {
                    siteAddress: 'Updated Address',
                    status: 'ACTIVE',
                })
            ).rejects.toThrow()
        })
    })

    // ============================================
    // SOFT DELETE
    // ============================================
    describe('SoftDeleteProject maintenance endpoint', () => {
        it('should reject manual project delete while BC-managed Project lifecycle is enabled', async () => {
            const controller = new ProjectController()

            await expect(controller.handleDelete({ params: { id: 'project-id' } } as any, {} as any))
                .rejects.toMatchObject({
                    num: 503,
                    message: 'Project manual create/delete is temporarily unavailable because projects are managed from Business Central.',
                })
        })
    })

    // Temporarily skipped because Project lifecycle is BC-managed and manual delete currently returns 503.
    describe.skip('SoftDeleteProject legacy behavior', () => {
        it('should soft-delete project, mutate code, and hide it from default reads', async () => {
            const customer = await createTestCustomer()
            const created = await createProjectFixture({
                code: 'PRJ-DEL-001',
                name: 'Project Delete Test',
                CustomerId: customer.id,
                siteAddress: 'Delete Address',
                status: 'ACTIVE',
            })

            await softDeleteProjectUseCase.execute(created.id)

            const { Project } = (global as any).DB_PRIMARY

            const activeRow = await Project.findByPk(created.id)
            expect(activeRow).toBeNull()

            const deleted = await Project.findByPk(created.id, { paranoid: false })
            expect(deleted).toBeDefined()
            expect(deleted.deletedAt).toBeTruthy()
            expect(deleted.code).toContain('__del__')

            await expect(getProjectUseCase.execute(created.id)).rejects.toThrow()

            const deletedResult = await getProjectUseCase.execute(created.id, 'deleted')
            expect(deletedResult.id).toBe(created.id)

            const activeList = await listProjectsUseCase.execute({})
            expect(activeList.records.find((row: any) => row.id === created.id)).toBeUndefined()

            const deletedList = await listProjectsUseCase.execute({ deletedScope: 'deleted' })
            expect(deletedList.records.some((row: any) => row.id === created.id)).toBe(true)
        })

        it('should reject deleting project that is assigned to account', async () => {
            const customer = await createTestCustomer()
            const project = await createProjectFixture({
                code: 'PRJ-DEL-ACC-1',
                name: 'Project Assigned To Account',
                CustomerId: customer.id,
                siteAddress: 'Address',
                status: 'ACTIVE',
            })

            await createTestCustomerAccount(customer.id, {
                fullName: 'Assigned User',
                ProjectIds: [project.id],
            })

            await expect(
                softDeleteProjectUseCase.execute(project.id)
            ).rejects.toThrow()
        })

        it('should reject deleting project that is assigned to order', async () => {
            const customer = await createTestCustomer()
            const project = await createProjectFixture({
                code: 'PRJ-DEL-ORD-1',
                name: 'Project Assigned To Order',
                CustomerId: customer.id,
                siteAddress: 'Address',
                status: 'ACTIVE',
            })

            const account = await createTestCustomerAccount(customer.id, {
                fullName: 'Order Creator',
                ProjectIds: [project.id],
            })
            const truck = await createTestTruck()
            const panel = await createTestPanelProduct()
            await assignProductsToProject(project.id, [panel.id])

            await createTestOrder({
                projectId: project.id,
                accountId: account.id,
                truckId: truck.id,
                panelProductId: panel.id,
            })

            await expect(
                softDeleteProjectUseCase.execute(project.id)
            ).rejects.toThrow()
        })
    })

    // ============================================
    // RESTORE
    // ============================================
    describe('RestoreProject', () => {
        it('should restore soft-deleted project', async () => {
            const customer = await createTestCustomer()
            const project = await createProjectFixture({
                code: 'PRJ-RESTORE-1',
                name: 'Restore Project',
                CustomerId: customer.id,
                siteAddress: 'Address',
                status: 'ACTIVE',
            })

            await softDeleteProjectFixture(project.id)
            await restoreProjectUseCase.execute(project.id)

            const { Project } = (global as any).DB_PRIMARY
            const restored = await Project.findByPk(project.id)
            expect(restored).toBeDefined()
            expect(restored.deletedAt).toBeNull()
        })
    })

    // ============================================
    // BULK SOFT DELETE
    // ============================================
    describe('BulkSoftDeleteProject maintenance endpoint', () => {
        it('should reject manual project bulk delete while BC-managed Project lifecycle is enabled', async () => {
            const controller = new ProjectController()

            await expect(controller.handleBulkDelete({ body: { ids: ['project-id'] } } as any, {} as any))
                .rejects.toMatchObject({
                    num: 503,
                    message: 'Project manual create/delete is temporarily unavailable because projects are managed from Business Central.',
                })
        })
    })

    // Temporarily skipped because Project lifecycle is BC-managed and manual bulk delete currently returns 503.
    describe.skip('BulkSoftDeleteProject legacy behavior', () => {
        it('should bulk soft-delete multiple projects', async () => {
            const customer = await createTestCustomer()
            const projectA = await createProjectFixture({
                code: 'PRJ-BULK-A01',
                name: 'Bulk Project A',
                CustomerId: customer.id,
                siteAddress: 'Address A',
                status: 'ACTIVE',
            })
            const projectB = await createProjectFixture({
                code: 'PRJ-BULK-B01',
                name: 'Bulk Project B',
                CustomerId: customer.id,
                siteAddress: 'Address B',
                status: 'ACTIVE',
            })

            const result = await bulkSoftDeleteProjectUseCase.execute({
                ids: [projectA.id, projectB.id],
            })

            expect(result.count).toBe(2)

            const { Project } = (global as any).DB_PRIMARY
            const deletedRows = await Project.findAll({
                where: { id: [projectA.id, projectB.id] },
                paranoid: false,
            })

            expect(deletedRows).toHaveLength(2)
            deletedRows.forEach((row: any) => {
                expect(row.deletedAt).toBeTruthy()
                expect(row.code).toContain('__del__')
            })
        })

        it('should reject bulk delete when payload contains project assigned to account', async () => {
            const customer = await createTestCustomer()
            const blocking = await createProjectFixture({
                code: 'PRJ-BLK-ACC1',
                name: 'Blocking Project Account',
                CustomerId: customer.id,
                siteAddress: 'Address',
                status: 'ACTIVE',
            })
            const ok = await createProjectFixture({
                code: 'PRJ-BLK-ACC2',
                name: 'Bulk OK Project',
                CustomerId: customer.id,
                siteAddress: 'Address',
                status: 'ACTIVE',
            })

            await createTestCustomerAccount(customer.id, {
                fullName: 'Blocking User',
                ProjectIds: [blocking.id],
            })

            await expect(
                bulkSoftDeleteProjectUseCase.execute({ ids: [blocking.id, ok.id] })
            ).rejects.toThrow()
        })

        it('should reject bulk delete when payload contains project assigned to order', async () => {
            const customer = await createTestCustomer()
            const blocking = await createProjectFixture({
                code: 'PRJ-BLK-ORD1',
                name: 'Blocking Project Order',
                CustomerId: customer.id,
                siteAddress: 'Address',
                status: 'ACTIVE',
            })
            const ok = await createProjectFixture({
                code: 'PRJ-BLK-ORD2',
                name: 'Bulk OK Project 2',
                CustomerId: customer.id,
                siteAddress: 'Address',
                status: 'ACTIVE',
            })

            const account = await createTestCustomerAccount(customer.id, {
                fullName: 'Bulk Order Creator',
                ProjectIds: [blocking.id],
            })
            const truck = await createTestTruck()
            const panel = await createTestPanelProduct()
            await assignProductsToProject(blocking.id, [panel.id])

            await createTestOrder({
                projectId: blocking.id,
                accountId: account.id,
                truckId: truck.id,
                panelProductId: panel.id,
            })

            await expect(
                bulkSoftDeleteProjectUseCase.execute({ ids: [blocking.id, ok.id] })
            ).rejects.toThrow()
        })
    })

    // ============================================
    // BULK RESTORE
    // ============================================
    describe('BulkRestoreProject', () => {
        it('should bulk restore multiple soft-deleted projects', async () => {
            const customer = await createTestCustomer()
            const projectA = await createProjectFixture({
                code: 'PRJ-RSTR-A01',
                name: 'Restore Bulk A',
                CustomerId: customer.id,
                siteAddress: 'Address A',
                status: 'ACTIVE',
            })
            const projectB = await createProjectFixture({
                code: 'PRJ-RSTR-B01',
                name: 'Restore Bulk B',
                CustomerId: customer.id,
                siteAddress: 'Address B',
                status: 'ACTIVE',
            })

            await softDeleteProjectFixture(projectA.id)
            await softDeleteProjectFixture(projectB.id)

            const result = await bulkRestoreProjectUseCase.execute({
                ids: [projectA.id, projectB.id],
            })

            expect(result.count).toBe(2)

            const { Project } = (global as any).DB_PRIMARY
            const restoredRows = await Project.findAll({
                where: { id: [projectA.id, projectB.id] },
            })

            expect(restoredRows).toHaveLength(2)
            restoredRows.forEach((row: any) => {
                expect(row.deletedAt).toBeNull()
            })
        })
    })

    // ============================================
    // ASSIGN ACCOUNTS
    // ============================================
    describe('AssignAccountsToProject', () => {
        it('should assign accounts to project', async () => {
            const customer = await createTestCustomer()
            const project = await createProjectFixture({
                code: 'PRJ-ASGN-001',
                name: 'Project For Assignment',
                CustomerId: customer.id,
                siteAddress: 'Test Address',
                status: 'ACTIVE',
            })

            // Create accounts for same customer
            const account1 = await createTestCustomerAccount(customer.id, { fullName: 'Account One', ProjectIds: [project.id] })
            const account2 = await createTestCustomerAccount(customer.id, { fullName: 'Account Two', ProjectIds: [project.id] })

            const result = await assignAccountsToProjectUseCase.execute(project.id, {
                AccountIds: [account1.id, account2.id],
            })

            expect(result.assignedCount).toBe(2)

            // Verify accounts are assigned
            const { ProjectAccount } = (global as any).DB_PRIMARY
            const assignments = await ProjectAccount.count({ where: { ProjectId: project.id } })
            expect(assignments).toBe(2)
        })

        it('should throw error when project not found', async () => {
            await expect(
                assignAccountsToProjectUseCase.execute('non-existent-id', {
                    AccountIds: ['account-id'],
                })
            ).rejects.toThrow()
        })

        it('should reject accounts not belonging to project customer', async () => {
            const customer1 = await createTestCustomer({ company: 'Company A' })
            const customer2 = await createTestCustomer({ company: 'Company B' })

            const project = await createProjectFixture({
                code: 'PRJ-ASG2-001',
                name: 'Project for Customer 1',
                CustomerId: customer1.id,
                siteAddress: 'Test Address',
                status: 'ACTIVE',
            })

            // Create project for customer2 first (needed for account creation)
            const project2 = await createProjectFixture({
                code: 'PRJ-ASG2-002',
                name: 'Project for Customer 2',
                CustomerId: customer2.id,
                siteAddress: 'Test Address',
                status: 'ACTIVE',
            })

            // Create account for different customer
            const accountFromOtherCustomer = await createTestCustomerAccount(customer2.id, {
                fullName: 'Other Customer Account',
                ProjectIds: [project2.id],
            })

            await expect(
                assignAccountsToProjectUseCase.execute(project.id, {
                    AccountIds: [accountFromOtherCustomer.id],
                })
            ).rejects.toThrow()
        })
    })

    // ============================================
    // UNASSIGN ACCOUNTS
    // ============================================
    describe('UnassignAccountsFromProject', () => {
        it('should unassign accounts from project', async () => {
            const customer = await createTestCustomer()
            const project = await createProjectFixture({
                code: 'PRJ-UNASGN-01',
                name: 'Project For Unassignment',
                CustomerId: customer.id,
                siteAddress: 'Test Address',
                status: 'ACTIVE',
            })

            const account1 = await createTestCustomerAccount(customer.id, { fullName: 'Account One', ProjectIds: [project.id] })
            const account2 = await createTestCustomerAccount(customer.id, { fullName: 'Account Two', ProjectIds: [project.id] })

            const result = await unassignAccountsFromProjectUseCase.execute(project.id, {
                AccountIds: [account1.id, account2.id],
            })

            expect(result.removedCount).toBe(2)

            const { ProjectAccount } = (global as any).DB_PRIMARY
            const assignments = await ProjectAccount.count({ where: { ProjectId: project.id } })
            expect(assignments).toBe(0)
        })

        it('should throw error when project not found', async () => {
            await expect(
                unassignAccountsFromProjectUseCase.execute('non-existent-id', {
                    AccountIds: ['account-id'],
                })
            ).rejects.toThrow()
        })

        it('should reject accounts not belonging to project customer', async () => {
            const customer1 = await createTestCustomer({ company: 'Company A' })
            const customer2 = await createTestCustomer({ company: 'Company B' })

            const project = await createProjectFixture({
                code: 'PRJ-UNA2-001',
                name: 'Project for Customer 1',
                CustomerId: customer1.id,
                siteAddress: 'Test Address',
                status: 'ACTIVE',
            })

            const project2 = await createProjectFixture({
                code: 'PRJ-UNA2-002',
                name: 'Project for Customer 2',
                CustomerId: customer2.id,
                siteAddress: 'Test Address',
                status: 'ACTIVE',
            })

            const accountFromOtherCustomer = await createTestCustomerAccount(customer2.id, {
                fullName: 'Other Customer Account',
                ProjectIds: [project2.id],
            })

            await expect(
                unassignAccountsFromProjectUseCase.execute(project.id, {
                    AccountIds: [accountFromOtherCustomer.id],
                })
            ).rejects.toThrow()
        })
    })
})
