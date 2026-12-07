import { describe, expect, it } from 'vitest'
import { CreateOrderSchema, UpdateOrderSchema } from '../../../src/schemas/OrderSchema'

const validDeliveryPayload: Record<string, unknown> = {
    fulfillmentMethod: 'DELIVERY',
    TruckId: '00000000-0000-4000-8000-000000000001',
    truckCount: 1,
    lorryCrane: false,
    deliveryStartDate: '2026-09-20',
    deliveryEndDate: '2026-09-21',
    shippingName: 'Test Recipient',
    shippingCompany: 'Test Company',
    shippingAddress: '1 Test Road',
    postalCode: '123456',
    items: [{
        ProductMasterId: '00000000-0000-4000-8000-000000000002',
        quantity: 1,
        displayOrder: 1,
    }],
}

describe.each([
    ['CreateOrderSchema', CreateOrderSchema],
    ['UpdateOrderSchema', UpdateOrderSchema],
])('%s truckCount validation', (_name, schema) => {
    it('returns only the range error when truckCount is zero', () => {
        const result = schema.safeParse({
            ...validDeliveryPayload,
            truckCount: 0,
        })

        expect(result.success).toBe(false)
        if (result.success) return

        const issues = result.error.issues.filter((issue) => issue.path[0] === 'truckCount')

        expect(issues).toHaveLength(1)
        expect(issues[0]?.message).not.toBe('TruckCountRequiredForDelivery')
    })

    it.each([undefined, null])(
        'returns the required error when truckCount is %s',
        (truckCount) => {
            const result = schema.safeParse({
                ...validDeliveryPayload,
                truckCount,
            })

            expect(result.success).toBe(false)
            if (result.success) return

            const messages = result.error.issues
                .filter((issue) => issue.path[0] === 'truckCount')
                .map((issue) => issue.message)

            expect(messages).toEqual(['TruckCountRequiredForDelivery'])
        }
    )

    it.each([1, 20])('accepts truckCount %s', (truckCount) => {
        expect(schema.safeParse({ ...validDeliveryPayload, truckCount }).success).toBe(true)
    })

    it('rejects truckCount above 20', () => {
        const result = schema.safeParse({ ...validDeliveryPayload, truckCount: 21 })
        expect(result.success).toBe(false)
        if (result.success) return
        expect(result.error.issues).toEqual(expect.arrayContaining([
            expect.objectContaining({ path: ['truckCount'], message: 'OrderTruckCountTooHigh' }),
        ]))
    })
})

describe.each([
    ['CreateOrderSchema', CreateOrderSchema],
    ['UpdateOrderSchema', UpdateOrderSchema],
])('%s customer PO and item contract', (_name, schema) => {
    it('accepts a 25-character base and preserves case after trimming', () => {
        const result = schema.parse({ ...validDeliveryPayload, customerPoBase: `  ${'a'.repeat(25)}  ` })
        expect(result.customerPoBase).toBe('a'.repeat(25))
    })

    it('rejects a 26-character base', () => {
        const result = schema.safeParse({ ...validDeliveryPayload, customerPoBase: 'a'.repeat(26) })
        expect(result.success).toBe(false)
        if (result.success) return
        expect(result.error.issues).toEqual(expect.arrayContaining([
            expect.objectContaining({ path: ['customerPoBase'], message: 'OrderPoBaseTooLong' }),
        ]))
    })

    it.each(['', '   ', null])('normalizes explicit empty base %s to null', (customerPoBase) => {
        expect(schema.parse({ ...validDeliveryPayload, customerPoBase }).customerPoBase).toBeNull()
    })

    it('keeps an omitted base undefined for the usecase to preserve on update', () => {
        expect(schema.parse(validDeliveryPayload).customerPoBase).toBeUndefined()
    })

    it.each(['customerPoNumber', 'customerPoSuffix'])('strips server-owned field %s without changing the base', (field) => {
        for (const value of ['FORGED', null, 123, { malicious: true }]) {
            const result = schema.parse({ ...validDeliveryPayload, customerPoBase: 'VALID', [field]: value })
            expect(result).not.toHaveProperty(field)
            expect(result.customerPoBase).toBe('VALID')
        }
    })

    it.each([1, 50, 51])('enforces the combined item-row limit for %s rows', (count) => {
        const items = Array.from({ length: count }, (_, index) => ({
            ProductMasterId: '00000000-0000-4000-8000-000000000002',
            quantity: 1,
            displayOrder: index + 1,
        }))
        const result = schema.safeParse({ ...validDeliveryPayload, items })
        expect(result.success).toBe(count <= 50)
        if (!result.success) {
            expect(result.error.issues).toEqual(expect.arrayContaining([
                expect.objectContaining({ path: ['items'], message: 'OrderItemsTooMany' }),
            ]))
        }
    })

    it('rejects an empty item array', () => {
        expect(schema.safeParse({ ...validDeliveryPayload, items: [] }).success).toBe(false)
    })
})

describe('orderCreationMode contract', () => {
    it('defaults create mode to COMBINE', () => {
        expect(CreateOrderSchema.parse(validDeliveryPayload).orderCreationMode).toBe('COMBINE')
    })

    it.each(['SPLIT', 'REPEAT'])('accepts %s for delivery creation', (orderCreationMode) => {
        expect(CreateOrderSchema.parse({ ...validDeliveryPayload, orderCreationMode }).orderCreationMode).toBe(orderCreationMode)
    })

    it.each(['INVALID', null])('rejects invalid create mode %s', (orderCreationMode) => {
        expect(CreateOrderSchema.safeParse({ ...validDeliveryPayload, orderCreationMode }).success).toBe(false)
    })

    it.each([
        ['SPLIT', 'OrderSplitRequiresDelivery'],
        ['REPEAT', 'OrderRepeatRequiresDelivery'],
    ])('rejects %s for self collection', (orderCreationMode, message) => {
        const result = CreateOrderSchema.safeParse({
            ...validDeliveryPayload,
            fulfillmentMethod: 'SELF_COLLECTION',
            TruckId: null,
            truckCount: null,
            orderCreationMode,
        })
        expect(result.success).toBe(false)
        if (result.success) return
        expect(result.error.issues).toEqual(expect.arrayContaining([
            expect.objectContaining({ path: ['orderCreationMode'], message }),
        ]))
    })

    it('accepts self collection with default COMBINE', () => {
        expect(CreateOrderSchema.safeParse({
            ...validDeliveryPayload,
            fulfillmentMethod: 'SELF_COLLECTION',
            TruckId: null,
            truckCount: null,
        }).success).toBe(true)
    })

    it.each(['COMBINE', 'SPLIT', 'REPEAT', null])('rejects mode %s on update', (orderCreationMode) => {
        const result = UpdateOrderSchema.safeParse({ ...validDeliveryPayload, orderCreationMode })
        expect(result.success).toBe(false)
        if (result.success) return
        expect(result.error.issues).toEqual(expect.arrayContaining([
            expect.objectContaining({ path: ['orderCreationMode'], message: 'OrderCreationModeCreateOnly' }),
        ]))
    })
})

describe('deliveryPeriod contract', () => {
    it.each([
        ['DAY', '2026-09-20'],
        ['WEEK', '2026-09-26'],
        ['MONTH', '2026-10-20'],
    ])('accepts exact %s dates for all create modes', (deliveryPeriod, deliveryEndDate) => {
        for (const orderCreationMode of ['COMBINE', 'REPEAT', 'SPLIT']) {
            expect(CreateOrderSchema.safeParse({
                ...validDeliveryPayload, orderCreationMode, deliveryPeriod, deliveryEndDate,
            }).success).toBe(true)
        }
    })

    it.each(['DAY', 'WEEK', 'MONTH'])('reports %s mismatch on deliveryEndDate', (deliveryPeriod) => {
        const result = CreateOrderSchema.safeParse({ ...validDeliveryPayload, deliveryPeriod })
        expect(result.success).toBe(false)
        if (result.success) return
        expect(result.error.issues).toContainEqual(expect.objectContaining({
            path: ['deliveryEndDate'], message: 'OrderDeliveryPeriodDateMismatch',
        }))
    })

    it.each([undefined, null])('preserves legacy arbitrary ranges with period %s', (deliveryPeriod) => {
        expect(CreateOrderSchema.parse({
            ...validDeliveryPayload, deliveryPeriod, deliveryEndDate: '2027-03-20',
        }).deliveryPeriod).toBe(deliveryPeriod)
    })

    it.each(['YEAR', '', 1])('rejects invalid enum %s', (deliveryPeriod) => {
        const result = CreateOrderSchema.safeParse({ ...validDeliveryPayload, deliveryPeriod })
        expect(result.success).toBe(false)
        if (result.success) return
        expect(result.error.issues).toContainEqual(expect.objectContaining({
            path: ['deliveryPeriod'], message: 'OrderDeliveryPeriodInvalid',
        }))
    })

    it.each(['DAY', 'WEEK', 'MONTH'])('does not reinterpret collection dates using %s', (deliveryPeriod) => {
        expect(CreateOrderSchema.safeParse({
            ...validDeliveryPayload, fulfillmentMethod: 'SELF_COLLECTION',
            TruckId: null, truckCount: null, deliveryPeriod,
        }).success).toBe(true)
    })

    it.each(['DAY', 'WEEK', 'MONTH', null])('rejects create-only period %s on edit', (deliveryPeriod) => {
        const result = UpdateOrderSchema.safeParse({ ...validDeliveryPayload, deliveryPeriod })
        expect(result.success).toBe(false)
        if (result.success) return
        expect(result.error.issues).toContainEqual(expect.objectContaining({
            path: ['deliveryPeriod'], message: 'OrderDeliveryPeriodCreateOnly',
        }))
    })

    it.each(['deliveryStartDate', 'deliveryEndDate'])('rejects malformed %s without calendar exceptions', (field) => {
        for (const value of ['2026-02-30', 'not-a-date', '2026-09-20T00:00:00Z']) {
            const result = CreateOrderSchema.safeParse({ ...validDeliveryPayload, deliveryPeriod: 'MONTH', [field]: value })
            expect(result.success).toBe(false)
            if (result.success) continue
            expect(result.error.issues.some(issue => issue.path[0] === field)).toBe(true)
            expect(result.error.issues.some(issue => issue.message === 'OrderDeliveryPeriodDateMismatch')).toBe(false)
        }
    })
})
