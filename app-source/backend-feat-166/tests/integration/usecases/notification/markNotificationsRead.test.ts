/**
 * MarkNotificationsRead Integration Tests
 */
import { beforeAll, describe, it, expect } from 'vitest'
import { markNotificationsReadUseCase, countUnreadNotificationsUseCase } from '../../../../src/usecases/notification'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestNotification,
    createTestProject,
    ROLE_ID,
} from '../../../fixtures'
import { cleanTablesAndReseed } from '../../../setup'

describe('MarkNotificationsRead', () => {
    let customer: { id: string }
    let projectA: { id: string }
    let projectB: { id: string }
    let account: { id: string }
    let otherAccount: { id: string }
    let notifId: number
    let otherNotifId: number
    const getDb = () => (global as any).DB_PRIMARY
    const seedBaseline = async () => {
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
        otherAccount = await createTestCustomerAccount(customer.id, {
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [projectB.id],
        })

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
            projectId: projectA.id,
        })

        await createTestNotification(otherAccount.id, {
            title: 't3',
            message: 'm3',
            refId: '3',
            projectId: projectB.id,
        })

        const { Notification } = getDb()
        const first = await Notification.findOne({ where: { RefId: '1' } })
        notifId = first.id
        const other = await Notification.findOne({ where: { RefId: '3' } })
        otherNotifId = other.id
    }

    beforeAll(async () => {
        await seedBaseline()
    })

    it('should mark a single notification as read', async () => {
        await markNotificationsReadUseCase.execute({
            data: { id: notifId },
            userActive: {
                id: account.id,
                RoleId: ROLE_ID.CUSTOMER_CREATOR,
                CustomerId: customer.id,
                activeProjectId: projectA.id,
            },
        })

        const { Notification } = getDb()
        const record = await Notification.findByPk(notifId)
        expect(record.isRead).toBe(true)
    })

    it('should mark all notifications as read for the user', async () => {
        await markNotificationsReadUseCase.execute({
            data: { id: 'all' },
            userActive: {
                id: account.id,
                RoleId: ROLE_ID.CUSTOMER_CREATOR,
                CustomerId: customer.id,
                activeProjectId: projectA.id,
            },
        })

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

    it('should not mark notifications outside active project scope', async () => {
        await markNotificationsReadUseCase.execute({
            data: { id: 'all' },
            userActive: {
                id: account.id,
                RoleId: ROLE_ID.CUSTOMER_CREATOR,
                CustomerId: customer.id,
                activeProjectId: projectA.id,
            },
        })

        const { Notification } = getDb()
        const other = await Notification.findByPk(otherNotifId)
        expect(other.isRead).toBe(false)
    })

    it('should not mark notifications owned by another user', async () => {
        await markNotificationsReadUseCase.execute({
            data: { id: otherNotifId },
            userActive: {
                id: account.id,
                RoleId: ROLE_ID.CUSTOMER_CREATOR,
                CustomerId: customer.id,
                activeProjectId: projectA.id,
            },
        })

        const { Notification } = getDb()
        const other = await Notification.findByPk(otherNotifId)
        expect(other.isRead).toBe(false)
    })
})
