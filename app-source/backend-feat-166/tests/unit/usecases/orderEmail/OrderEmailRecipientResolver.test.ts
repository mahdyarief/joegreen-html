import { describe, expect, it, vi, afterEach } from 'vitest'
import { orderEmailRecipientResolver } from '../../../../src/usecases/orderEmail/helpers/OrderEmailRecipientResolver'
import { ORDER_EMAIL_EVENT, OrderEmailContext } from '../../../../src/usecases/orderEmail/types'

describe('OrderEmailRecipientResolver', () => {
    const context: OrderEmailContext = {
        orderId: 1,
        orderCode: 'ABCDEFGHIJKLMNO/2026/05/000001',
        projectId: 'project-1',
        customerPo: 'PO-001',
        rejectNote: null,
        companyName: 'GUO SHENG CONSTRUCTION PTE LTD',
        projectName: '16 LOYANG DRIVE',
        projectCode: 'ABCDEFGHIJKLMNO',
        orderDate: '26 May 2025',
        truckCapacity: 'Standard (30 ton)',
        totalWeight: '34,000.50 KG',
        deliveryDatePlan: '28 May 2025 - 30 May 2025',
        customerCreatorId: 'creator-1',
        customerCreatorName: 'Customer Creator',
        customerCreatorEmail: 'creator@example.com',
    }

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('should resolve creator and customer approvers for ORDER_UPDATED_BY_ADMIN with dedupe by email', async () => {
        vi.spyOn(orderEmailRecipientResolver, 'resolveCustomerCreator').mockReturnValue([
            {
                id: 'creator-1',
                email: 'Creator@Example.com',
                fullName: 'Customer Creator',
            },
        ])
        vi.spyOn(orderEmailRecipientResolver, 'resolveCustomerApprovers').mockResolvedValue([
            {
                id: 'approver-1',
                email: 'approver@example.com',
                fullName: 'Customer Approver',
            },
            {
                id: 'approver-2',
                email: 'creator@example.com',
                fullName: 'Creator Duplicate',
            },
        ])

        const recipients = await orderEmailRecipientResolver.resolveForEvent(
            ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_ADMIN,
            context
        )

        expect(recipients).toEqual([
            {
                id: 'approver-2',
                email: 'creator@example.com',
                fullName: 'Creator Duplicate',
            },
            {
                id: 'approver-1',
                email: 'approver@example.com',
                fullName: 'Customer Approver',
            },
        ])
    })

    it('should resolve creator only for ORDER_UPDATED_BY_PROJECT_EDITOR', async () => {
        const creatorSpy = vi.spyOn(orderEmailRecipientResolver, 'resolveCustomerCreator').mockReturnValue([
            {
                id: 'creator-1',
                email: 'creator@example.com',
                fullName: 'Customer Creator',
            },
        ])
        const approverSpy = vi.spyOn(orderEmailRecipientResolver, 'resolveCustomerApprovers')

        const recipients = await orderEmailRecipientResolver.resolveForEvent(
            ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_PROJECT_EDITOR,
            context
        )

        expect(recipients).toEqual([
            {
                id: 'creator-1',
                email: 'creator@example.com',
                fullName: 'Customer Creator',
            },
        ])
        expect(creatorSpy).toHaveBeenCalledWith(context)
        expect(approverSpy).not.toHaveBeenCalled()
    })
})
