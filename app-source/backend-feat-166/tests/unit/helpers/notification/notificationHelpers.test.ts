/**
 * Notification Helpers Unit Tests
 * Tests for pure helper functions (no DB dependency)
 */
import { describe, it, expect } from 'vitest'
import { buildNotificationScope } from '../../../../src/usecases/notification/helpers/NotificationScopeHelper'
import { buildNotificationTemplate, truncateNotificationMessage } from '../../../../src/usecases/notification/helpers/NotificationTemplateHelper'
import { normalizeUserIds } from '../../../../src/usecases/notification/helpers/NotificationRecipientHelper'

describe('NotificationScopeHelper', () => {
    it('should scope by UserId and ProjectId for external accounts', () => {
        const where = buildNotificationScope({
            id: 'user-1',
            CustomerId: 'customer-1',
            activeProjectId: 'project-1',
        })

        expect(where).toEqual({
            UserId: 'user-1',
            ProjectId: 'project-1',
        })
    })

    it('should scope by UserId only for internal accounts', () => {
        const where = buildNotificationScope({
            id: 'admin-1',
            CustomerId: null,
        })

        expect(where).toEqual({
            UserId: 'admin-1',
        })
    })

    it('should ignore activeProjectId for internal accounts', () => {
        const where = buildNotificationScope({
            id: 'admin-1',
            CustomerId: null,
            activeProjectId: 'project-1',
        })

        expect(where).toEqual({
            UserId: 'admin-1',
        })
    })
})

describe('NotificationTemplateHelper', () => {
    it('should build template with orderCode', () => {
        const { title, message } = buildNotificationTemplate('ORDER_CREATED', {
            orderCode: 'ABCDEFGHIJKLMNO/2026/05/000001',
        })

        expect(title).toBeTruthy()
        expect(message).toContain('ABCDEFGHIJKLMNO/2026/05/000001')
    })

    it('should append rejection note when provided', () => {
        const { message } = buildNotificationTemplate('ORDER_REJECTED_BY_ADMIN', {
            orderCode: 'ABCDEFGHIJKLMNO/2026/05/000002',
            note: 'Invalid data',
        })

        expect(message).toContain('ABCDEFGHIJKLMNO/2026/05/000002')
        expect(message).toContain('Invalid data')
        expect(message).toContain('Reason:')
    })

    it('should not append rejection note when missing', () => {
        const { message } = buildNotificationTemplate('ORDER_REJECTED_BY_CUSTOMER', {
            orderCode: 'ABCDEFGHIJKLMNO/2026/05/000003',
        })

        expect(message).toContain('ABCDEFGHIJKLMNO/2026/05/000003')
        expect(message).not.toContain('Reason:')
    })

    it('should truncate message when exceeding max length', () => {
        const longMessage = 'a'.repeat(50)
        const truncated = truncateNotificationMessage(longMessage, 10)
        expect(truncated.length).toBe(10)
        expect(truncated.endsWith('...')).toBe(true)
    })

    it('should return original message when within max length', () => {
        const message = 'short'
        const truncated = truncateNotificationMessage(message, 10)
        expect(truncated).toBe(message)
    })
})

describe('NotificationRecipientHelper', () => {
    it('should normalize user ids (remove duplicates and falsy)', () => {
        const result = normalizeUserIds(['u1', '', 'u2', 'u1', null as any, undefined as any])
        expect(result).toEqual(['u1', 'u2'])
    })
})
