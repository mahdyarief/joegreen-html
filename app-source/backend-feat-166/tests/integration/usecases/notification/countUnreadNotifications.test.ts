/**
 * CountUnreadNotifications Integration Tests
 */
import { beforeAll, describe, it, expect } from 'vitest'
import { countUnreadNotificationsUseCase } from '../../../../src/usecases/notification'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestNotification,
    createTestProject,
    ROLE_ID,
} from '../../../fixtures'
import { cleanTablesAndReseed } from '../../../setup'

describe('CountUnreadNotifications', () => {
    let customer: { id: string }
    let projectA: { id: string }
    let projectB: { id: string }
    let account: { id: string }
    let admin: { id: string }

    beforeAll(async () => {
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
        const { Notification } = (global as any).DB_PRIMARY
        await Notification.update(
            { isRead: true },
            { where: { title: 't3', UserId: account.id } }
        )
    })

    it('should count unread notifications only for active project (customer scope)', async () => {
        const result = await countUnreadNotificationsUseCase.execute({
            userActive: {
                id: account.id,
                RoleId: ROLE_ID.CUSTOMER_CREATOR,
                CustomerId: customer.id,
                activeProjectId: projectA.id,
            },
        })

        expect(result.count).toBe(1)
    })

    it('should ignore project scope for admin roles', async () => {
        const result = await countUnreadNotificationsUseCase.execute({
            userActive: {
                id: admin.id,
                RoleId: ROLE_ID.ADMIN,
                CustomerId: null,
                activeProjectId: projectB.id,
            },
        })

        expect(result.count).toBe(1)
    })

    it('should return 0 when all notifications are read', async () => {
        const { Notification } = (global as any).DB_PRIMARY
        await Notification.update({ isRead: true }, { where: { UserId: account.id } })

        const result = await countUnreadNotificationsUseCase.execute({
            userActive: {
                id: account.id,
                RoleId: ROLE_ID.CUSTOMER_CREATOR,
                CustomerId: customer.id,
                activeProjectId: projectA.id,
            },
        })

        expect(result.count).toBe(0)
    })
})
