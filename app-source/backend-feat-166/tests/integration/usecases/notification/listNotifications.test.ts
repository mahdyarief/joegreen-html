/**
 * ListNotifications Integration Tests
 */
import { beforeAll, describe, it, expect } from 'vitest'
import { listNotificationsUseCase } from '../../../../src/usecases/notification'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestNotification,
    createTestProject,
    ROLE_ID,
} from '../../../fixtures'
import { cleanTablesAndReseed } from '../../../setup'

describe('ListNotifications', () => {
    let customer: { id: string }
    let projectA: { id: string }
    let projectB: { id: string }
    let account: { id: string }
    let admin: { id: string }
    const seedBaseActors = async () => {
        await cleanTablesAndReseed(
            'tb_notification',
            'tb_project_account',
            'tb_account',
            'tb_project',
            'tb_customer',
            'tb_sequence'
        )

        customer = await createTestCustomer()
        projectA = await createTestProject(customer.id)
        projectB = await createTestProject(customer.id)
        account = await createTestCustomerAccount(customer.id, {
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [projectA.id],
        })
        admin = await createTestInternalAccount({ RoleId: ROLE_ID.ADMIN })

    }

    const seedNotifications = async () => {
        await createTestNotification(account.id, {
            title: 't1',
            message: 'm1',
            refId: '1',
            projectId: projectA.id,
        })

        await createTestNotification(account.id, {
            title: 't2',
            message: 'm2',
            refId: '2',
            projectId: projectB.id,
        })

        await createTestNotification(account.id, {
            title: 't3',
            message: 'm3',
            refId: '3',
            projectId: projectA.id,
        })

        await createTestNotification(admin.id, {
            title: 'admin-1',
            message: 'admin-m1',
            type: 'ORDER_SENT',
            refId: '99',
            projectId: projectA.id,
        })
    }

    beforeAll(async () => {
        await seedBaseActors()
        await seedNotifications()
        const { Notification } = (global as any).DB_PRIMARY
        await Notification.update(
            { isRead: true },
            { where: { title: 't3', UserId: account.id } }
        )
    })

    it('should return notifications only for active project (customer scope)', async () => {
        const result = await listNotificationsUseCase.execute({
            query: { page: 1, pageSize: 10 },
            userActive: {
                id: account.id,
                RoleId: ROLE_ID.CUSTOMER_CREATOR,
                CustomerId: customer.id,
                activeProjectId: projectA.id,
            },
        })

        expect(result.count).toBe(2)
        expect(result.records.length).toBe(2)
        expect(result.records.every((r: any) => r.ProjectId === projectA.id)).toBe(true)
    })

    it('should filter by unread status', async () => {
        const result = await listNotificationsUseCase.execute({
            query: { page: 1, pageSize: 10, status: 'unread' },
            userActive: {
                id: account.id,
                RoleId: ROLE_ID.CUSTOMER_CREATOR,
                CustomerId: customer.id,
                activeProjectId: projectA.id,
            },
        })

        expect(result.records.length).toBe(1)
        expect(result.records[0].isRead).toBe(false)
    })

    it('should filter by read status', async () => {
        const result = await listNotificationsUseCase.execute({
            query: { page: 1, pageSize: 10, status: 'read' },
            userActive: {
                id: account.id,
                RoleId: ROLE_ID.CUSTOMER_CREATOR,
                CustomerId: customer.id,
                activeProjectId: projectA.id,
            },
        })

        expect(result.records.length).toBe(1)
        expect(result.records[0].isRead).toBe(true)
    })

    it('should not filter by project for admin roles', async () => {
        const result = await listNotificationsUseCase.execute({
            query: { page: 1, pageSize: 10 },
            userActive: {
                id: admin.id,
                RoleId: ROLE_ID.ADMIN,
                CustomerId: null,
                activeProjectId: projectB.id,
            },
        })

        expect(result.count).toBe(1)
        expect(result.records[0].ProjectId).toBe(projectA.id)
    })
})
