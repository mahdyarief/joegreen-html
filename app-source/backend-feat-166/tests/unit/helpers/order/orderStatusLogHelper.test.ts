/**
 * OrderStatusLogHelper Unit Tests
 */
import { describe, it, expect } from 'vitest'
import { ORDER, ORDER_LOG_EVENT_TYPE } from '../../../../src/constants/AppConstants'
import {
    getAutoStatusNote,
    getOrderLogEventName,
    getOrderLogStatusLabel,
    getOrderActionNote,
    getOrderTransitionNote,
    isRejectionStatus,
    buildStatusLogRows,
    ORDER_ACTION_LOG,
    ORDER_TRANSITION_NOTE,
} from '../../../../src/usecases/orderStatusLog/helpers/OrderStatusLogHelper'

describe('OrderStatusLogHelper', () => {
    describe('isRejectionStatus', () => {
        it('should return true for rejection statuses', () => {
            expect(isRejectionStatus(ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER)).toBe(true)
            expect(isRejectionStatus(ORDER.STATUS.ORDER_REJECTED_BY_ADMIN)).toBe(true)
        })

        it('should return false for non-rejection statuses', () => {
            expect(isRejectionStatus(ORDER.STATUS.ORDER_CREATED)).toBe(false)
            expect(isRejectionStatus(ORDER.STATUS.ORDER_SENT)).toBe(false)
        })
    })

    describe('getAutoStatusNote', () => {
        it('should build note with actor role when required', () => {
            expect(getAutoStatusNote(ORDER.STATUS.ORDER_CREATED, 'Customer Creator')).toBe(
                'Order submitted by Customer Creator'
            )
            expect(getAutoStatusNote(ORDER.STATUS.ORDER_CONFIRMED, 'Admin')).toBe('Confirmed by Admin')
        })

        it('should build fixed notes for core statuses', () => {
            expect(getAutoStatusNote(ORDER.STATUS.ORDER_SENT, 'Any')).toBe('Order sent for confirmation')
            expect(getAutoStatusNote(ORDER.STATUS.ORDER_CANCELLED, 'Admin')).toBe('Cancelled by Admin')
            // expect(getAutoStatusNote(ORDER.STATUS.ON_DELIVERY, 'Any')).toBe('Delivery Order uploaded')
            // expect(getAutoStatusNote(ORDER.STATUS.DELIVERED, 'Any')).toBe('Proof of Delivery uploaded')
        })

        it('should return null for rejection statuses', () => {
            expect(getAutoStatusNote(ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER, 'Any')).toBeNull()
            expect(getAutoStatusNote(ORDER.STATUS.ORDER_REJECTED_BY_ADMIN, 'Any')).toBeNull()
        })
    })

    describe('getOrderActionNote', () => {
        it('should build action-only notes for admin edit flows', () => {
            expect(getOrderActionNote(ORDER_ACTION_LOG.ADMIN_EDITED)).toBe('Admin edited order data')
            expect(getOrderActionNote(ORDER_ACTION_LOG.ADMIN_ALLOWED_CUSTOMER_EDIT)).toBe(
                'Admin allowed customer to edit confirmed order'
            )
        })
    })

    describe('getOrderTransitionNote', () => {
        it('should build contextual notes for custom transition flows', () => {
            expect(getOrderTransitionNote(ORDER_TRANSITION_NOTE.REVISION_SUBMITTED)).toBe(
                'Revision submitted'
            )
            expect(
                getOrderTransitionNote(ORDER_TRANSITION_NOTE.CONFIRMED_EDIT_RESUBMITTED)
            ).toBe('Customer submitted confirmed order edit for re-approval')
        })
    })

    describe('buildStatusLogRows', () => {
        it('should build rows with auto note when note is not provided', () => {
            const rows = buildStatusLogRows({
                orders: [{ id: 1 }, { id: 2 }],
                fromStatus: null,
                toStatus: ORDER.STATUS.ORDER_CREATED,
                actionByAccountId: 'user-1',
                actorRole: 'Customer Creator',
            })

            expect(rows.length).toBe(2)
            expect(rows[0].OrderId).toBe(1)
            expect(rows[0].note).toBe('Order submitted by Customer Creator')
        })

        it('should use custom note when provided', () => {
            const rows = buildStatusLogRows({
                orders: [{ id: 10 }],
                fromStatus: ORDER.STATUS.ORDER_SENT,
                toStatus: ORDER.STATUS.ORDER_CONFIRMED,
                actionByAccountId: 'user-1',
                actorRole: 'Admin',
                note: 'Custom note',
            })

            expect(rows[0].note).toBe('Custom note')
        })
    })

    describe('replacement claim timeline labels', () => {
        it('should resolve replacement claim event names and labels', () => {
            expect(
                getOrderLogEventName(ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_UNDER_REVIEW)
            ).toBe('REPLACEMENT_CLAIM_UNDER_REVIEW')
            expect(
                getOrderLogStatusLabel({
                    eventType: ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_SUBMITTED,
                    toStatus: ORDER.STATUS.ORDER_CONFIRMED,
                })
            ).toBe('Replacement Claim Submitted')
            expect(
                getOrderLogStatusLabel({
                    eventType: ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_APPROVED,
                    toStatus: ORDER.STATUS.ORDER_CONFIRMED,
                })
            ).toBe('Replacement Claim Approved')
        })
    })
})
