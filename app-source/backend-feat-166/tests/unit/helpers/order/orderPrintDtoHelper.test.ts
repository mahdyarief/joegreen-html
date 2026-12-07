/**
 * OrderPrintDtoHelper Unit Tests
 * Focused on display-mapping and metadata visibility rules for order print.
 */
import { describe, expect, it } from 'vitest'
import { ORDER, ORDER_LOG_EVENT_TYPE, PRODUCT_MASTER } from '../../../../src/constants/AppConstants'
import {
    buildOrderPrintPdfInput,
    getActiveCycleLogs,
} from '../../../../src/usecases/order/helpers/OrderPrintDtoHelper'

const baseOrder = () => ({
    orderCode: 'ABCDEFGHIJKLMNO/2026/05/000123',
    status: ORDER.STATUS.ORDER_CREATED,
    fulfillmentMethod: ORDER.FULFILLMENT_METHOD.DELIVERY,
    truckSize: 'STANDARD',
    truckMaxLoadTon: 30,
    truckCount: 3,
    customerPoNumber: 'PO-001',
    createdAt: new Date('2026-03-05T07:38:46Z'),
    deliveryStartDate: '2026-03-08',
    deliveryEndDate: '2026-03-11',
    shippingName: 'KHINE THANT',
    shippingPhone: '6636 6966 EXT 107',
    shippingAddress: '16 LOYANG DRIVE',
    postalCode: '508942',
    totalWeightKg: 40941.52,
    Project: {
        name: '16 LOYANG DRIVE',
        siteAddress: '16 LOYANG DRIVE',
        postalCode: '508942',
        Customer: {
            company: 'GUO SHENG CONSTRUCTION PTE LTD',
            registrationNumber: 'BC-CUST-001',
            businessRegistrationNumber: '201234567A',
            fullAddress: '16 LOYANG DRIVE',
            phone: '6636 6966',
        },
    },
    CreatedByAccount: {
        fullName: 'JAMES W',
    },
})

const baseItems = () => ([
    {
        category: PRODUCT_MASTER.CATEGORY.PANEL,
        snapProductName: '200mm Panel',
        itemCode: 'PC20064042002700W30',
        snapProductCode: 'PC20064042002700W30',
        snapDisplaySpecification: '200 x 64 x 4 x 200 mm (W30)',
        quantity: 2,
        totalWeightKg: 40,
    },
    {
        category: PRODUCT_MASTER.CATEGORY.ACCESSORY,
        snapProductName: 'Joe Bond Adhesive',
        itemCode: '20000001',
        snapProductCode: '20000001',
        snapDisplaySpecification: '600 ml cartridge',
        quantity: 2,
        totalWeightKg: 2,
    },
])

const baseLogs = () => ([
    {
        toStatus: ORDER.STATUS.ORDER_CREATED,
        createdAt: new Date('2026-03-05T07:38:46Z'),
        ActionByAccount: { fullName: 'JAMES W' },
    },
    {
        toStatus: ORDER.STATUS.ORDER_SENT,
        createdAt: new Date('2026-03-05T08:00:00Z'),
        ActionByAccount: { fullName: 'KHINE THANT' },
    },
    {
        toStatus: ORDER.STATUS.ORDER_CONFIRMED,
        createdAt: new Date('2026-03-05T09:00:00Z'),
        ActionByAccount: { fullName: 'ADMIN JOE' },
    },
])

const logsOrderSentThenRejectedByAdmin = () => ([
    {
        toStatus: ORDER.STATUS.ORDER_CREATED,
        createdAt: new Date('2026-03-05T07:38:46Z'),
        ActionByAccount: { fullName: 'JAMES W' },
    },
    {
        toStatus: ORDER.STATUS.ORDER_SENT,
        createdAt: new Date('2026-03-05T08:00:00Z'),
        ActionByAccount: { fullName: 'KHINE THANT' },
    },
    {
        toStatus: ORDER.STATUS.ORDER_REJECTED_BY_ADMIN,
        createdAt: new Date('2026-03-05T08:30:00Z'),
        ActionByAccount: { fullName: 'ADMIN JOE' },
    },
])

const logsOrderSentOnly = () => ([
    {
        toStatus: ORDER.STATUS.ORDER_CREATED,
        createdAt: new Date('2026-03-05T07:38:46Z'),
        ActionByAccount: { fullName: 'JAMES W' },
    },
    {
        toStatus: ORDER.STATUS.ORDER_SENT,
        createdAt: new Date('2026-03-05T08:00:00Z'),
        ActionByAccount: { fullName: 'KHINE THANT' },
    },
])

const logsOrderSentThenConfirmedThenCancelled = () => ([
    {
        toStatus: ORDER.STATUS.ORDER_CREATED,
        createdAt: new Date('2026-03-05T07:38:46Z'),
        ActionByAccount: { fullName: 'JAMES W' },
    },
    {
        toStatus: ORDER.STATUS.ORDER_SENT,
        createdAt: new Date('2026-03-05T08:00:00Z'),
        ActionByAccount: { fullName: 'KHINE THANT' },
    },
    {
        toStatus: ORDER.STATUS.ORDER_CONFIRMED,
        createdAt: new Date('2026-03-05T09:00:00Z'),
        ActionByAccount: { fullName: 'ADMIN JOE' },
    },
    {
        toStatus: ORDER.STATUS.ORDER_CANCELLED,
        createdAt: new Date('2026-03-05T10:00:00Z'),
        ActionByAccount: { fullName: 'ADMIN JOE' },
    },
])

const logsConfirmedThenActionOnlyCreatedEvent = () => ([
    {
        toStatus: ORDER.STATUS.ORDER_CREATED,
        createdAt: new Date('2026-03-05T07:38:46Z'),
        eventType: ORDER_LOG_EVENT_TYPE.ORDER_STATUS_CHANGED,
        ActionByAccount: { fullName: 'JAMES W' },
    },
    {
        toStatus: ORDER.STATUS.ORDER_SENT,
        createdAt: new Date('2026-03-05T08:00:00Z'),
        eventType: ORDER_LOG_EVENT_TYPE.ORDER_STATUS_CHANGED,
        ActionByAccount: { fullName: 'KHINE THANT' },
    },
    {
        toStatus: ORDER.STATUS.ORDER_CONFIRMED,
        createdAt: new Date('2026-03-05T09:00:00Z'),
        eventType: ORDER_LOG_EVENT_TYPE.ORDER_STATUS_CHANGED,
        ActionByAccount: { fullName: 'ADMIN JOE' },
    },
    {
        toStatus: ORDER.STATUS.ORDER_CREATED,
        createdAt: new Date('2026-03-06T10:30:00Z'),
        eventType: ORDER_LOG_EVENT_TYPE.ORDER_ACTION,
        ActionByAccount: { fullName: 'ACTION USER' },
    },
])

const logsResetThenCancelled = () => ([
    {
        toStatus: ORDER.STATUS.ORDER_CREATED,
        createdAt: new Date('2026-03-05T07:38:46Z'),
        ActionByAccount: { fullName: 'JAMES W' },
    },
    {
        toStatus: ORDER.STATUS.ORDER_SENT,
        createdAt: new Date('2026-03-05T08:00:00Z'),
        ActionByAccount: { fullName: 'KHINE THANT' },
    },
    {
        toStatus: ORDER.STATUS.ORDER_REJECTED_BY_ADMIN,
        createdAt: new Date('2026-03-05T08:30:00Z'),
        ActionByAccount: { fullName: 'ADMIN JOE' },
    },
    {
        toStatus: ORDER.STATUS.ORDER_CREATED,
        createdAt: new Date('2026-03-06T07:00:00Z'),
        ActionByAccount: { fullName: 'JAMES W' },
    },
    {
        toStatus: ORDER.STATUS.ORDER_CANCELLED,
        createdAt: new Date('2026-03-06T08:00:00Z'),
        ActionByAccount: { fullName: 'ADMIN JOE' },
    },
])

function getRowValue(
    rows: Array<{ label: string; value: string }>,
    label: string
) {
    const row = rows.find((item) => item.label === label)
    return row?.value
}

describe('OrderPrintDtoHelper', () => {
    describe('getActiveCycleLogs', () => {
        it('should keep only the latest workflow cycle after a revision reset', () => {
            const logs = [
                {
                    toStatus: ORDER.STATUS.ORDER_CREATED,
                    createdAt: new Date('2026-03-01T01:00:00Z'),
                },
                {
                    toStatus: ORDER.STATUS.ORDER_SENT,
                    createdAt: new Date('2026-03-01T02:00:00Z'),
                },
                {
                    toStatus: ORDER.STATUS.ORDER_CREATED,
                    createdAt: new Date('2026-03-02T01:00:00Z'),
                },
                {
                    toStatus: ORDER.STATUS.ORDER_SENT,
                    createdAt: new Date('2026-03-02T02:00:00Z'),
                },
            ]

            const result = getActiveCycleLogs(logs as any)

            expect(result).toHaveLength(2)
            expect(result[0].toStatus).toBe(ORDER.STATUS.ORDER_CREATED)
            expect(result[1].toStatus).toBe(ORDER.STATUS.ORDER_SENT)
        })
    })

    describe('buildOrderPrintPdfInput', () => {
        it('should map order_sent into incoming order and show customer approver only', () => {
            const result = buildOrderPrintPdfInput({
                order: {
                    ...baseOrder(),
                    status: ORDER.STATUS.ORDER_SENT,
                },
                items: baseItems(),
                statusLogs: logsOrderSentOnly() as any,
            })

            expect(getRowValue(result.orderDetailRight, 'ORDER STATUS')).toBe('INCOMING ORDER')
            expect(getRowValue(result.companyDetailLeft, 'REGISTRATION NUMBER')).toBe('201234567A')
            expect(getRowValue(result.shippingDetailRight, 'CONTACT PERSON & PHONE')).toBe(
                'KHINE THANT'
            )
            expect(getRowValue(result.footerRows, 'APPROVED BY')).toBe('KHINE THANT')
            expect(result.panelItems).toHaveLength(1)
            expect(result.accessoryItems).toHaveLength(1)
        })

        it('should format a delivery period with different dates as dd-MM-yyyy range', () => {
            const result = buildOrderPrintPdfInput({
                order: baseOrder(),
                items: baseItems(),
                statusLogs: baseLogs() as any,
            })

            expect(getRowValue(result.orderDetailRight, 'DELIVERY PERIOD')).toBe(
                '08-03-2026 - 11-03-2026'
            )
        })

        it('should display an identical delivery start and end date only once', () => {
            const result = buildOrderPrintPdfInput({
                order: {
                    ...baseOrder(),
                    deliveryStartDate: '2026-03-08',
                    deliveryEndDate: '2026-03-08',
                },
                items: baseItems(),
                statusLogs: baseLogs() as any,
            })

            expect(getRowValue(result.orderDetailRight, 'DELIVERY PERIOD')).toBe('08-03-2026')
        })

        it('should map panel and accessory descriptions from display specification', () => {
            const result = buildOrderPrintPdfInput({
                order: baseOrder(),
                items: baseItems(),
                statusLogs: baseLogs() as any,
            })

            expect(result.panelItems[0].description).toBe('200 x 64 x 4 x 200 mm (W30)')
            expect(result.accessoryItems[0].description).toBe('600 ml cartridge')
        })

        it('should fallback null and empty accessory descriptions to a dash', () => {
            const items = [
                {
                    ...baseItems()[1],
                    snapDisplaySpecification: null,
                },
                {
                    ...baseItems()[1],
                    itemCode: '20000002',
                    snapProductCode: '20000002',
                    snapDisplaySpecification: '',
                },
            ]
            const result = buildOrderPrintPdfInput({
                order: baseOrder(),
                items,
                statusLogs: baseLogs() as any,
            })

            expect(result.accessoryItems.map((item) => item.description)).toEqual(['-', '-'])
        })

        it('should use business registration number for print registration number, not Customer No.', () => {
            const result = buildOrderPrintPdfInput({
                order: {
                    ...baseOrder(),
                    Project: {
                        ...baseOrder().Project,
                        Customer: {
                            ...baseOrder().Project.Customer,
                            registrationNumber: 'BC-CUSTOMER-NO-001',
                            businessRegistrationNumber: 'BUS-REG-001',
                        },
                    },
                },
                items: baseItems(),
                statusLogs: baseLogs() as any,
            })

            expect(getRowValue(result.companyDetailLeft, 'REGISTRATION NUMBER')).toBe('BUS-REG-001')
        })

        it('should not fallback to Customer No. when business registration number is empty', () => {
            const result = buildOrderPrintPdfInput({
                order: {
                    ...baseOrder(),
                    Project: {
                        ...baseOrder().Project,
                        Customer: {
                            ...baseOrder().Project.Customer,
                            registrationNumber: 'BC-CUSTOMER-NO-001',
                            businessRegistrationNumber: null,
                        },
                    },
                },
                items: baseItems(),
                statusLogs: baseLogs() as any,
            })

            expect(getRowValue(result.companyDetailLeft, 'REGISTRATION NUMBER')).toBe('-')
        })

        it('should use shipping name as contact and ignore deprecated shipping phone', () => {
            const nameOnly = buildOrderPrintPdfInput({
                order: {
                    ...baseOrder(),
                    shippingPhone: null,
                },
                items: baseItems(),
                statusLogs: baseLogs() as any,
            })

            const phoneOnly = buildOrderPrintPdfInput({
                order: {
                    ...baseOrder(),
                    shippingName: null,
                },
                items: baseItems(),
                statusLogs: baseLogs() as any,
            })

            expect(getRowValue(nameOnly.shippingDetailRight, 'CONTACT PERSON & PHONE')).toBe(
                'KHINE THANT'
            )
            expect(getRowValue(phoneOnly.shippingDetailRight, 'CONTACT PERSON & PHONE')).toBe(
                '-'
            )
        })

        it('should hide truck count for self collection while keeping shipping detail and truck capacity visible', () => {
            const result = buildOrderPrintPdfInput({
                order: {
                    ...baseOrder(),
                    fulfillmentMethod: ORDER.FULFILLMENT_METHOD.SELF_COLLECTION,
                    truckSize: null,
                    truckMaxLoadTon: null,
                    truckCount: null,
                    shippingName: null,
                    shippingPhone: null,
                    shippingAddress: null,
                    postalCode: null,
                },
                items: baseItems(),
                statusLogs: baseLogs() as any,
            })

            expect(getRowValue(result.shippingDetailLeft, 'PROJECT NAME')).toBe('16 LOYANG DRIVE')
            expect(getRowValue(result.shippingDetailLeft, 'SHIPPING ADDRESS')).toBe('-')
            expect(getRowValue(result.shippingDetailRight, 'POSTAL CODE')).toBe('-')
            expect(getRowValue(result.shippingDetailRight, 'CONTACT PERSON & PHONE')).toBe('-')
            expect(getRowValue(result.orderDetailRight, 'TRUCK CAPACITY')).toBe('SELF COLLECTION')
            expect(getRowValue(result.orderDetailRight, 'NUMBER OF TRUCK')).toBeUndefined()
        })

        it('should show approver but keep confirmed metadata hidden for rejected admin orders', () => {
            const result = buildOrderPrintPdfInput({
                order: {
                    ...baseOrder(),
                    status: ORDER.STATUS.ORDER_REJECTED_BY_ADMIN,
                },
                items: baseItems(),
                statusLogs: logsOrderSentThenRejectedByAdmin() as any,
            })

            expect(getRowValue(result.footerRows, 'APPROVED BY')).toBe('KHINE THANT')
        })

        it('should show approver only for cancelled orders after order_sent in the active cycle', () => {
            const result = buildOrderPrintPdfInput({
                order: {
                    ...baseOrder(),
                    status: ORDER.STATUS.ORDER_CANCELLED,
                },
                items: baseItems(),
                statusLogs: logsOrderSentThenRejectedByAdmin() as any,
            })

            expect(getRowValue(result.footerRows, 'APPROVED BY')).toBe('KHINE THANT')
        })

        it('should show created-by and approved-by footer rows for confirmed orders', () => {
            const result = buildOrderPrintPdfInput({
                order: {
                    ...baseOrder(),
                    status: ORDER.STATUS.ORDER_CONFIRMED,
                },
                items: baseItems(),
                statusLogs: baseLogs() as any,
            })

            expect(getRowValue(result.footerRows, 'CREATED BY')).toBe('JAMES W')
            expect(getRowValue(result.footerRows, 'APPROVED BY')).toBe('KHINE THANT')
            expect(result.totalWeight).toBe('40,941.52 KG')
        })

        it('should ignore non-order-status timeline events when resolving active cycle metadata', () => {
            const result = buildOrderPrintPdfInput({
                order: {
                    ...baseOrder(),
                    status: ORDER.STATUS.ORDER_CONFIRMED,
                },
                items: baseItems(),
                statusLogs: logsConfirmedThenActionOnlyCreatedEvent() as any,
            })

            expect(getRowValue(result.footerRows, 'APPROVED BY')).toBe('KHINE THANT')
        })

        it('should keep approved by visible for cancelled orders after confirmation in the active cycle', () => {
            const result = buildOrderPrintPdfInput({
                order: {
                    ...baseOrder(),
                    status: ORDER.STATUS.ORDER_CANCELLED,
                },
                items: baseItems(),
                statusLogs: logsOrderSentThenConfirmedThenCancelled() as any,
            })

            expect(getRowValue(result.footerRows, 'APPROVED BY')).toBe('KHINE THANT')
        })

        it('should reset approval metadata after the order returns to order_created', () => {
            const result = buildOrderPrintPdfInput({
                order: {
                    ...baseOrder(),
                    status: ORDER.STATUS.ORDER_CANCELLED,
                },
                items: baseItems(),
                statusLogs: logsResetThenCancelled() as any,
            })

            expect(getRowValue(result.footerRows, 'APPROVED BY')).toBe('-')
        })
    })
})
