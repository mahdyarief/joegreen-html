/**
 * Multi-Project Auth Integration Tests
 * Tests for customer account project context management
 */
import { beforeAll, beforeEach, describe, it, expect } from 'vitest'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestProject,
    createTestPanelProduct,
    createTestAccessoryProduct,
    assignProductsToProject,
    enableSelfCollectionForProjectProducts,
    ROLE_ID,
} from '../../../fixtures'
import { loginUseCase } from '../../../../src/usecases/auth/LoginUseCase'
import { getProfileUseCase } from '../../../../src/usecases/auth/GetProfileUseCase'
import { setContextUseCase } from '../../../../src/usecases/auth/SetContextUseCase'
import { authHelper } from '../../../../src/helpers/AuthHelper'
import { cacheHelper } from '../../../../src/helpers/CacheHelper'

describe('Multi-Project Auth', () => {
    beforeAll(async () => {
        await cleanTablesAndReseed(
            'tb_project_allowed_product',
            'tb_project_account',
            'tb_product_master',
            'tb_account',
            'tb_project',
            'tb_customer',
            'tb_upload',
            'tb_sequence'
        )
    })

    beforeEach(async () => {
        await cacheHelper.clear()
    })

    // ============================================
    // LOGIN USE CASE TESTS
    // ============================================
    describe('LoginUseCase', () => {
        it('should block login when customer has 0 projects assigned', async () => {
            // Arrange - Create account with 1 project 
            const customer = await createTestCustomer()
            const tempProject = await createTestProject(customer.id)
            const account = await createTestCustomerAccount(customer.id, {
                email: 'no-project@test.com',
                ProjectIds: [tempProject.id],
            })

            // Remove project assignment to simulate 0 projects
            const { ProjectAccount } = (global as any).DB_PRIMARY
            await ProjectAccount.destroy({
                where: { AccountId: account.id },
            })

            // Act & Assert
            await expect(
                loginUseCase.execute({
                    email: 'no-project@test.com',
                    password: 'TestPassword123!',
                })
            ).rejects.toThrow('No project assigned to your account')
        })

        it('should auto-select project when customer has exactly 1 project', async () => {
            // Arrange
            const customer = await createTestCustomer()
            const project = await createTestProject(customer.id)
            const account = await createTestCustomerAccount(customer.id, {
                email: 'one-project@test.com',
                ProjectIds: [project.id],
            })

            // Act
            const result = await loginUseCase.execute({
                email: 'one-project@test.com',
                password: 'TestPassword123!',
            })

            // Assert
            expect(result.context.projectContextRequired).toBe(false)

            // Verify context was auto-set
            const { context } = await authHelper.getFullUserState(account.id)
            expect(context?.activeProjectId).toBe(project.id)
        })

        it('should require context selection when customer has 2+ projects', async () => {
            // Arrange
            const customer = await createTestCustomer()
            const project1 = await createTestProject(customer.id, { name: 'Project 1' })
            const project2 = await createTestProject(customer.id, { name: 'Project 2' })
            const account = await createTestCustomerAccount(customer.id, {
                email: 'multi-project@test.com',
                ProjectIds: [project1.id, project2.id],
            })

            // Act
            const result = await loginUseCase.execute({
                email: 'multi-project@test.com',
                password: 'TestPassword123!',
            })

            // Assert
            expect(result.context.projectContextRequired).toBe(true)

            // Verify context was NOT auto-set
            const { context } = await authHelper.getFullUserState(account.id)
            expect(context?.activeProjectId).toBeUndefined()
        })

        it('should return projectContextRequired=false for internal users', async () => {
            // Arrange
            await createTestInternalAccount({
                email: 'admin@test.com',
                RoleId: ROLE_ID.ADMIN,
            })

            // Act
            const result = await loginUseCase.execute({
                email: 'admin@test.com',
                password: 'TestPassword123!',
            })

            // Assert
            expect(result.context.projectContextRequired).toBe(false)
        })
    })

    // ============================================
    // GET PROFILE USE CASE TESTS
    // ============================================
    describe('GetProfileUseCase', () => {
        const createProfileWithActiveProject = async () => {
            const customer = await createTestCustomer()
            const project = await createTestProject(customer.id)
            const testEmail = `profile-${Date.now()}-${Math.random()}@test.com`
            const account = await createTestCustomerAccount(customer.id, {
                email: testEmail,
                ProjectIds: [project.id],
            })

            await loginUseCase.execute({
                email: testEmail,
                password: 'TestPassword123!',
            })

            return { customer, project, account }
        }

        it('should return projects array for customer users', async () => {
            // Arrange
            const customer = await createTestCustomer()
            const project1 = await createTestProject(customer.id, { name: 'Project A' })
            const project2 = await createTestProject(customer.id, { name: 'Project B' })
            const testEmail = `test-projects-${Date.now()}@test.com`
            const account = await createTestCustomerAccount(customer.id, {
                email: testEmail,
                ProjectIds: [project1.id, project2.id],
            })

            // Login to populate session
            await loginUseCase.execute({
                email: testEmail,
                password: 'TestPassword123!',
            })

            // Act
            const profile = await getProfileUseCase.execute(account.id)

            // Assert
            expect(profile.projects).toHaveLength(2)
            expect(profile.projects.map(p => p.id)).toContain(project1.id)
            expect(profile.projects.map(p => p.id)).toContain(project2.id)
        })

        it('should return empty projects array for internal users', async () => {
            // Arrange
            const testEmail = `admin-${Date.now()}@test.com`
            const admin = await createTestInternalAccount({
                email: testEmail,
                RoleId: ROLE_ID.ADMIN
            })

            // Login to populate session
            await loginUseCase.execute({
                email: testEmail,
                password: 'TestPassword123!',
            })

            // Act
            const profile = await getProfileUseCase.execute(admin.id)

            // Assert
            expect(profile.projects).toEqual([])
        })

        it('should return activeProject when context is set', async () => {
            // Arrange
            const customer = await createTestCustomer()
            const project = await createTestProject(customer.id, {
                shipToContact: 'Project Receiver Contact',
            })
            const testEmail = `active-ctx-${Date.now()}@test.com`
            const account = await createTestCustomerAccount(customer.id, {
                email: testEmail,
                ProjectIds: [project.id],
            })

            // Login (auto-selects single project)
            await loginUseCase.execute({
                email: testEmail,
                password: 'TestPassword123!',
            })

            // Act
            const profile = await getProfileUseCase.execute(account.id)

            // Assert
            expect(profile.activeProject).not.toBeNull()
            expect(profile.activeProject?.id).toBe(project.id)
            expect(profile.activeProject?.shipToContact).toBe('Project Receiver Contact')
        })

        it.each([
            {
                name: 'NONE',
                enablePanel: false,
                enableAccessory: false,
                expected: 'NONE',
                panelOverrides: { thicknessMm: 101 },
            },
            {
                name: 'ACCESSORY_ONLY',
                enablePanel: false,
                enableAccessory: true,
                expected: 'ACCESSORY_ONLY',
                panelOverrides: { thicknessMm: 102 },
            },
            {
                name: 'PANEL_ONLY',
                enablePanel: true,
                enableAccessory: false,
                expected: 'PANEL_ONLY',
                panelOverrides: { thicknessMm: 103 },
            },
            {
                name: 'BOTH',
                enablePanel: true,
                enableAccessory: true,
                expected: 'BOTH',
                panelOverrides: { thicknessMm: 104 },
            },
        ])(
            'should return selfCollectionMode=$expected when active project has $name self-collection setup',
            async ({ enablePanel, enableAccessory, expected, panelOverrides }) => {
                const { project, account } = await createProfileWithActiveProject()
                const panel = await createTestPanelProduct(panelOverrides)
                const accessory = await createTestAccessoryProduct()

                await assignProductsToProject(project.id, [panel.id, accessory.id])

                const enabledIds = [
                    ...(enablePanel ? [panel.id] : []),
                    ...(enableAccessory ? [accessory.id] : []),
                ]

                if (enabledIds.length > 0) {
                    await enableSelfCollectionForProjectProducts(project.id, enabledIds)
                }

                const profile = await getProfileUseCase.execute(account.id)

                expect(profile.activeProject).not.toBeNull()
                expect(profile.activeProject?.selfCollectionMode).toBe(expected)
            }
        )

        it('should return activeProject=null when context not set', async () => {
            // Arrange
            const customer = await createTestCustomer()
            const project1 = await createTestProject(customer.id)
            const project2 = await createTestProject(customer.id)
            const testEmail = `no-ctx-${Date.now()}@test.com`
            const account = await createTestCustomerAccount(customer.id, {
                email: testEmail,
                ProjectIds: [project1.id, project2.id],
            })

            // Login (does NOT auto-select for multi-project)
            await loginUseCase.execute({
                email: testEmail,
                password: 'TestPassword123!',
            })

            // Act
            const profile = await getProfileUseCase.execute(account.id)

            // Assert
            expect(profile.activeProject).toBeNull()
        })

        it('should return projectContextRequired=true when multi-project + no context', async () => {
            // Arrange
            const customer = await createTestCustomer()
            const project1 = await createTestProject(customer.id)
            const project2 = await createTestProject(customer.id)
            const testEmail = `ctx-req-${Date.now()}@test.com`
            const account = await createTestCustomerAccount(customer.id, {
                email: testEmail,
                ProjectIds: [project1.id, project2.id],
            })

            // Login
            await loginUseCase.execute({
                email: testEmail,
                password: 'TestPassword123!',
            })

            // Act
            const profile = await getProfileUseCase.execute(account.id)

            // Assert
            expect(profile.projectContextRequired).toBe(true)
        })
    })

    // ============================================
    // SET CONTEXT USE CASE TESTS
    // ============================================
    describe('SetContextUseCase', () => {
        it('should set active project and return project info', async () => {
            // Arrange
            const customer = await createTestCustomer()
            const project1 = await createTestProject(customer.id, { name: 'Project Alpha' })
            const project2 = await createTestProject(customer.id, { name: 'Project Beta' })
            const testEmail = `set-ctx-${Date.now()}@test.com`
            const account = await createTestCustomerAccount(customer.id, {
                email: testEmail,
                ProjectIds: [project1.id, project2.id],
            })

            // Login first
            await loginUseCase.execute({
                email: testEmail,
                password: 'TestPassword123!',
            })

            // Act
            const result = await setContextUseCase.execute(account.id, {
                ProjectId: project1.id,
            })

            // Assert
            expect(result.activeProject.id).toBe(project1.id)
            expect(result.activeProject.name).toBe('Project Alpha')
        })

        it('should reject project not assigned to user', async () => {
            // Arrange
            const customer = await createTestCustomer()
            const assignedProject = await createTestProject(customer.id, { name: 'Assigned' })
            const unassignedProject = await createTestProject(customer.id, { name: 'Unassigned' })
            const testEmail = `reject-unassigned-${Date.now()}@test.com`
            const account = await createTestCustomerAccount(customer.id, {
                email: testEmail,
                ProjectIds: [assignedProject.id], // Only assigned project
            })

            // Login
            await loginUseCase.execute({
                email: testEmail,
                password: 'TestPassword123!',
            })

            // Act & Assert
            await expect(
                setContextUseCase.execute(account.id, {
                    ProjectId: unassignedProject.id,
                })
            ).rejects.toThrow('You are not assigned to this project')
        })

        it('should reject inactive project', async () => {
            // Arrange
            const customer = await createTestCustomer()
            const activeProject = await createTestProject(customer.id, { status: 'ACTIVE' })
            const inactiveProject = await createTestProject(customer.id, { status: 'INACTIVE' })
            const testEmail = `reject-inactive-${Date.now()}@test.com`
            const account = await createTestCustomerAccount(customer.id, {
                email: testEmail,
                ProjectIds: [activeProject.id, inactiveProject.id],
            })

            // Login
            await loginUseCase.execute({
                email: testEmail,
                password: 'TestPassword123!',
            })

            // Act & Assert
            await expect(
                setContextUseCase.execute(account.id, {
                    ProjectId: inactiveProject.id,
                })
            ).rejects.toThrow('You are not assigned to this project')
        })

        it('should reject for non-customer users', async () => {
            // Arrange
            const adminEmail = `admin-reject-${Date.now()}@test.com`
            const admin = await createTestInternalAccount({
                email: adminEmail,
                RoleId: ROLE_ID.ADMIN
            })
            const customer = await createTestCustomer()
            const project = await createTestProject(customer.id)

            // Login
            await loginUseCase.execute({
                email: adminEmail,
                password: 'TestPassword123!',
            })

            // Act & Assert
            await expect(
                setContextUseCase.execute(admin.id, {
                    ProjectId: project.id,
                })
            ).rejects.toThrow('You are not assigned to this project')
        })
    })

    // ============================================
    // CONTEXT PERSISTENCE TESTS
    // ============================================
    describe('Context Persistence', () => {
        it('should preserve activeProjectId across multiple GetProfile calls', async () => {
            // Arrange
            const customer = await createTestCustomer()
            const project = await createTestProject(customer.id)
            const testEmail = `persist-${Date.now()}@test.com`
            const account = await createTestCustomerAccount(customer.id, {
                email: testEmail,
                ProjectIds: [project.id],
            })

            // Login (auto-select)
            await loginUseCase.execute({
                email: testEmail,
                password: 'TestPassword123!',
            })

            // Act - Call GetProfile multiple times
            const profile1 = await getProfileUseCase.execute(account.id)
            const profile2 = await getProfileUseCase.execute(account.id)
            const profile3 = await getProfileUseCase.execute(account.id)

            // Assert
            expect(profile1.activeProject?.id).toBe(project.id)
            expect(profile2.activeProject?.id).toBe(project.id)
            expect(profile3.activeProject?.id).toBe(project.id)
        })

        it('should allow switching context via SetContext', async () => {
            // Arrange
            const customer = await createTestCustomer()
            const project1 = await createTestProject(customer.id, { name: 'First' })
            const project2 = await createTestProject(customer.id, { name: 'Second' })
            const testEmail = `switch-${Date.now()}@test.com`
            const account = await createTestCustomerAccount(customer.id, {
                email: testEmail,
                ProjectIds: [project1.id, project2.id],
            })

            // Login
            await loginUseCase.execute({
                email: testEmail,
                password: 'TestPassword123!',
            })

            // Act - Set to project1
            await setContextUseCase.execute(account.id, { ProjectId: project1.id })
            const profile1 = await getProfileUseCase.execute(account.id)

            // Act - Switch to project2
            await setContextUseCase.execute(account.id, { ProjectId: project2.id })
            const profile2 = await getProfileUseCase.execute(account.id)

            // Assert
            expect(profile1.activeProject?.id).toBe(project1.id)
            expect(profile2.activeProject?.id).toBe(project2.id)
        })
    })

    // ============================================
    // CONTEXT INVALIDATION TESTS
    // ============================================
    describe('Context Invalidation', () => {
        it('should invalidate context when project is removed from user', async () => {
            // Arrange
            const customer = await createTestCustomer()
            const project1 = await createTestProject(customer.id)
            const project2 = await createTestProject(customer.id)
            const testEmail = `invalidate-${Date.now()}@test.com`
            const account = await createTestCustomerAccount(customer.id, {
                email: testEmail,
                ProjectIds: [project1.id, project2.id],
            })

            // Login and set context
            await loginUseCase.execute({
                email: testEmail,
                password: 'TestPassword123!',
            })
            await setContextUseCase.execute(account.id, { ProjectId: project1.id })

            // Verify context is set
            const profileBefore = await getProfileUseCase.execute(account.id)
            expect(profileBefore.activeProject?.id).toBe(project1.id)

            // Act - Remove project from user (simulate by invalidating session)
            await authHelper.invalidateSession(account.id)

            // Re-login with only project2
            const { ProjectAccount } = (global as any).DB_PRIMARY
            await ProjectAccount.destroy({
                where: { AccountId: account.id, ProjectId: project1.id },
            })

            await loginUseCase.execute({
                email: testEmail,
                password: 'TestPassword123!',
            })

            // Assert - Context should not reference removed project
            const profileAfter = await getProfileUseCase.execute(account.id)
            expect(profileAfter.projects.map(p => p.id)).not.toContain(project1.id)
        })

        it('should not return inactive project in profile projects list', async () => {
            // Arrange
            const customer = await createTestCustomer()
            const activeProject = await createTestProject(customer.id, { status: 'ACTIVE' })
            const testEmail = `inactive-prj-${Date.now()}@test.com`
            const account = await createTestCustomerAccount(customer.id, {
                email: testEmail,
                ProjectIds: [activeProject.id],
            })

            // Login
            await loginUseCase.execute({
                email: testEmail,
                password: 'TestPassword123!',
            })

            // Act - Make project inactive
            const { Project } = (global as any).DB_PRIMARY
            await Project.update(
                { status: 'INACTIVE' },
                { where: { id: activeProject.id } }
            )

            // Invalidate session to force refresh
            await authHelper.invalidateSession(account.id)

            // Re-login
            await expect(
                loginUseCase.execute({
                    email: testEmail,
                    password: 'TestPassword123!',
                })
            ).rejects.toThrow('No project assigned to your account')
        })
    })
})
