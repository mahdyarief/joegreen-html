/**
 * CreateNotifications Integration Tests
 */
import { beforeAll, describe, it, expect } from 'vitest'
import { createNotificationsUseCase } from '../../../../src/usecases/notification'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestProject,
    ROLE_ID,
} from '../../../fixtures'
import { cleanTablesAndReseed } from '../../../setup'

describe('CreateNotifications', () => {
    let customer: { id: string }
    let project: { id: string }
    let customerAccount: { id: string }
    let adminAccount: { id: string }
    const getDb = () => (global as any).DB_PRIMARY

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
        project = await createTestProject(customer.id)
        customerAccount = await createTestCustomerAccount(customer.id, {
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project.id],
        })
        adminAccount = await createTestInternalAccount({ RoleId: ROLE_ID.ADMIN })
    })

    it('should create notifications for multiple users', async () => {
        const refId = `multi-${Date.now()}`
        const result = await createNotificationsUseCase.execute({
            userIds: [customerAccount.id, adminAccount.id],
            title: 't1',
            message: 'm1',
            type: 'ORDER_CREATED',
            ref: 'order',
            refId,
            projectId: project.id,
        })

        expect(result.count).toBe(2)

        const { Notification } = getDb()
        const count = await Notification.count({ where: { title: 't1', RefId: refId } })
        expect(count).toBe(2)
    })

    it('should store RefId as string and allow null project', async () => {
        await createNotificationsUseCase.execute({
            userIds: [adminAccount.id],
            title: 't2',
            message: 'm2',
            type: 'ORDER_SENT',
            ref: 'order',
            refId: 123,
            projectId: null,
        })

        const { Notification } = getDb()
        const record = await Notification.findOne({
            where: { UserId: adminAccount.id, title: 't2', RefId: '123' },
        })
        expect(record.RefId).toBe('123')
        expect(record.ProjectId).toBeNull()
    })
})
