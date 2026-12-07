import { beforeEach, describe, expect, it, vi } from 'vitest'

import { projectDeleteGuardHelper } from '../../../../src/usecases/project/helpers/ProjectDeleteGuardHelper'

describe('ProjectDeleteGuardHelper', () => {
    beforeEach(() => {
        ;(global as any).DB_PRIMARY = {
            Order: {
                count: vi.fn(),
                findAll: vi.fn(),
            },
            ProjectAccount: {
                count: vi.fn(),
                findAll: vi.fn(),
            },
        }
    })

    describe('single reference checks', () => {
        it('should not throw when project is not assigned to orders', async () => {
            ;(global as any).DB_PRIMARY.Order.count.mockResolvedValue(0)

            await expect(
                projectDeleteGuardHelper.ensureProjectIsNotAssignedToOrders('project-1')
            ).resolves.toBeUndefined()
        })

        it('should throw with count when project is assigned to orders', async () => {
            ;(global as any).DB_PRIMARY.Order.count.mockResolvedValue(4)

            await expect(
                projectDeleteGuardHelper.ensureProjectIsNotAssignedToOrders('project-1')
            ).rejects.toThrow('This project is still assigned to 4 order(s) and cannot be deleted.')
        })

        it('should not throw when project is not assigned to accounts', async () => {
            ;(global as any).DB_PRIMARY.ProjectAccount.count.mockResolvedValue(0)

            await expect(
                projectDeleteGuardHelper.ensureProjectIsNotAssignedToAccounts('project-1')
            ).resolves.toBeUndefined()
        })

        it('should throw with count when project is assigned to accounts', async () => {
            ;(global as any).DB_PRIMARY.ProjectAccount.count.mockResolvedValue(2)

            await expect(
                projectDeleteGuardHelper.ensureProjectIsNotAssignedToAccounts('project-1')
            ).rejects.toThrow('This project is still assigned to 2 account(s) and cannot be deleted.')
        })
    })

    describe('bulk reference checks', () => {
        const projects = [
            { id: 'project-1' } as any,
            { id: 'project-2' } as any,
        ]

        it('should not throw when no projects are assigned to orders', async () => {
            ;(global as any).DB_PRIMARY.Order.findAll.mockResolvedValue([])

            await expect(
                projectDeleteGuardHelper.ensureProjectsAreNotAssignedToOrders(projects)
            ).resolves.toBeUndefined()
        })

        it('should throw with first blocking project order count', async () => {
            ;(global as any).DB_PRIMARY.Order.findAll.mockResolvedValue([
                { ProjectId: 'project-2', count: '9' },
                { ProjectId: 'project-1', count: '3' },
            ])

            await expect(
                projectDeleteGuardHelper.ensureProjectsAreNotAssignedToOrders(projects)
            ).rejects.toThrow('This project is still assigned to 3 order(s) and cannot be deleted.')
        })

        it('should not throw when no projects are assigned to accounts', async () => {
            ;(global as any).DB_PRIMARY.ProjectAccount.findAll.mockResolvedValue([])

            await expect(
                projectDeleteGuardHelper.ensureProjectsAreNotAssignedToAccounts(projects)
            ).resolves.toBeUndefined()
        })

        it('should throw with first blocking project account count', async () => {
            ;(global as any).DB_PRIMARY.ProjectAccount.findAll.mockResolvedValue([
                { ProjectId: 'project-2', count: '5' },
                { ProjectId: 'project-1', count: '2' },
            ])

            await expect(
                projectDeleteGuardHelper.ensureProjectsAreNotAssignedToAccounts(projects)
            ).rejects.toThrow('This project is still assigned to 2 account(s) and cannot be deleted.')
        })
    })
})
