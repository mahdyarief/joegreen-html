/**
 * OrderValidationHelper Unit Tests
 * Tests for pure validation functions (no DB dependency)
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { Op } from 'sequelize'
import {
    validateDeliveryDates,
    validatePanelLength,
    validateOrderPanelLengths,
    validateProductsWithAllowed,
} from '../../../../src/usecases/order/helpers/OrderValidationHelper'
import { getDeliverySettings } from '../../../../src/helpers/DeliverySettingsHelper'
import { ITEM, ORDER, PRODUCT_MASTER } from '../../../../src/constants/AppConstants'
import { OrderItemSchema } from '../../../../src/schemas/OrderSchema'

vi.mock('../../../../src/helpers/DeliverySettingsHelper', () => ({
    getDeliverySettings: vi.fn(async () => ({
        leadTimeDays: 7,
        deliveryLeadTimeDays: 7,
        collectionLeadTimeDays: 0,
        blackoutValidationEnabled: false,
    })),
}))

describe('OrderValidationHelper', () => {
    describe('product-based order panel lengths', () => {
        it.each([0, -50, 3000.5, ITEM.MAX_PANEL_LENGTH_MM + 1])('rejects invalid basic schema length %s', (lengthMm) => {
            expect(OrderItemSchema.safeParse({
                ProductMasterId: '00000000-0000-4000-8000-000000000001', lengthMm, quantity: 1, displayOrder: 1,
            }).success).toBe(false)
        })

        const productId = 'panel-product'
        const product = {
            category: PRODUCT_MASTER.CATEGORY.PANEL,
            minLengthMm: 525,
            maxLengthMm: 3325,
            lengthStepMm: 50,
        }

        it.each([525, 575, 3325])('accepts a configured boundary or step-origin length: %s', (lengthMm) => {
            const products = new Map([[productId, product as any]])
            expect(() => validateOrderPanelLengths(products, [{ ProductMasterId: productId, lengthMm }])).not.toThrow()
        })

        it.each([524, 3326, 550])('rejects an out-of-range or off-step length: %s', (lengthMm) => {
            const products = new Map([[productId, product as any]])
            expect(() => validateOrderPanelLengths(products, [{ ProductMasterId: productId, lengthMm }])).toThrow()
        })

        it.each([
            [null, 3325, 50], [525, null, 50], [525, 3325, null],
            [0, 3325, 50], [525, 524, 50], [525, 3325, 0],
            [525, 3325, -50], [525.5, 3325, 50], [525, 3325, 2.5],
        ])('rejects invalid product configuration (%s, %s, %s)', (min, max, step) => {
            expect(() => validatePanelLength(575, min, max, step)).toThrow()
        })

        it('requires a panel length but permits accessories without length configuration', () => {
            const products = new Map([
                [productId, product as any],
                ['accessory', { category: PRODUCT_MASTER.CATEGORY.ACCESSORY } as any],
            ])
            expect(() => validateOrderPanelLengths(products, [{ ProductMasterId: productId }])).toThrow()
            expect(() => validateOrderPanelLengths(products, [{ ProductMasterId: 'accessory' }])).not.toThrow()
        })
    })

    // ============================================
    // DELIVERY DATES VALIDATION
    // ============================================
    describe('validateDeliveryDates', () => {
        beforeEach(() => {
            // Mock current date to 2026-01-19
            vi.useFakeTimers()
            vi.setSystemTime(new Date('2026-01-19'))
        })

        afterEach(() => {
            vi.useRealTimers()
        })

        it('should pass when dates are valid (start >= today + lead time, end >= start)', async () => {
            // Lead time is 7 days, so min start = 2026-01-26
            await expect(
                validateDeliveryDates('2026-01-26', '2026-01-30', ORDER.FULFILLMENT_METHOD.DELIVERY)
            ).resolves.toBeUndefined()
        })

        it('should pass when start equals end date', async () => {
            await expect(
                validateDeliveryDates('2026-01-26', '2026-01-26', ORDER.FULFILLMENT_METHOD.DELIVERY)
            ).resolves.toBeUndefined()
        })

        it('should throw when start date is too early', async () => {
            // 2026-01-23 < 2026-01-26 (min start)
            await expect(
                validateDeliveryDates('2026-01-23', '2026-01-30', ORDER.FULFILLMENT_METHOD.DELIVERY)
            ).rejects.toThrow()
        })

        it('should throw when end date is before start date', async () => {
            await expect(
                validateDeliveryDates('2026-01-30', '2026-01-26', ORDER.FULFILLMENT_METHOD.DELIVERY)
            ).rejects.toThrow()
        })

        it('should throw when blackout overlaps and validation enabled', async () => {
            ; (getDeliverySettings as any).mockResolvedValueOnce({
                leadTimeDays: 7,
                deliveryLeadTimeDays: 7,
                collectionLeadTimeDays: 0,
                blackoutValidationEnabled: true,
            })

                ; (global as any).DB_PRIMARY = {
                    DeliveryBlackout: {
                        findOne: vi.fn().mockResolvedValue({ id: 1 }),
                    },
                }

            await expect(
                validateDeliveryDates('2026-01-26', '2026-01-30', ORDER.FULFILLMENT_METHOD.DELIVERY)
            ).rejects.toThrow()
        })

        it('should use collection lead time for SELF_COLLECTION', async () => {
            ; (getDeliverySettings as any).mockResolvedValueOnce({
                leadTimeDays: 7,
                deliveryLeadTimeDays: 7,
                collectionLeadTimeDays: 0,
                blackoutValidationEnabled: false,
            })

            await expect(
                validateDeliveryDates('2026-01-19', '2026-01-19', ORDER.FULFILLMENT_METHOD.SELF_COLLECTION)
            ).resolves.toBeUndefined()
        })
    })

    // ============================================
    // PANEL LENGTH VALIDATION
    // ============================================
    describe('validatePanelLength', () => {
        // Product config: min=1000, max=6000, step=100
        const minLength = 1000
        const maxLength = 6000
        const step = 100

        it('should pass for valid length within range and step', () => {
            expect(() =>
                validatePanelLength(3000, minLength, maxLength, step)
            ).not.toThrow()
        })

        it('should pass for min length', () => {
            expect(() =>
                validatePanelLength(1000, minLength, maxLength, step)
            ).not.toThrow()
        })

        it('should pass for max length', () => {
            expect(() =>
                validatePanelLength(6000, minLength, maxLength, step)
            ).not.toThrow()
        })

        it('should throw when length below minimum', () => {
            expect(() =>
                validatePanelLength(900, minLength, maxLength, step)
            ).toThrow()
        })

        it('should throw when length above maximum', () => {
            expect(() =>
                validatePanelLength(6100, minLength, maxLength, step)
            ).toThrow()
        })

        it('should throw when length does not match step', () => {
            // 1050 is not valid (1000 + 50, but step is 100)
            expect(() =>
                validatePanelLength(1050, minLength, maxLength, step)
            ).toThrow()
        })
    })

    // ============================================
    // PRODUCT ELIGIBILITY VALIDATION
    // ============================================
    describe('validateProductsWithAllowed', () => {
        it('should pass for DELIVERY when products are published and allowed', async () => {
            const findAll = vi.fn().mockResolvedValue([
                {
                    id: 'panel-1',
                    category: PRODUCT_MASTER.CATEGORY.PANEL,
                },
                {
                    id: 'acc-1',
                    category: PRODUCT_MASTER.CATEGORY.ACCESSORY,
                },
            ])

                ; (global as any).DB_PRIMARY = {
                    ProductMaster: { findAll },
                    ProjectAllowedProduct: {},
                }

            const result = await validateProductsWithAllowed(
                'project-1',
                ['panel-1', 'acc-1'],
                ORDER.FULFILLMENT_METHOD.DELIVERY
            )

            const query = findAll.mock.calls[0][0]
            expect(query.where.status).toBe(PRODUCT_MASTER.STATUS.PUBLISHED)
            expect(query.where.id[Op.in]).toEqual(['panel-1', 'acc-1'])
            expect(result.size).toBe(2)
        })

        it('should add selfCollectionEnabled filter for SELF_COLLECTION without forcing category', async () => {
            const findAll = vi.fn().mockResolvedValue([
                {
                    id: 'panel-1',
                    category: PRODUCT_MASTER.CATEGORY.PANEL,
                },
            ])

                ; (global as any).DB_PRIMARY = {
                    ProductMaster: { findAll },
                    ProjectAllowedProduct: {},
                }

            await validateProductsWithAllowed(
                'project-1',
                ['panel-1'],
                ORDER.FULFILLMENT_METHOD.SELF_COLLECTION
            )

            const query = findAll.mock.calls[0][0]
            expect(query.where.status).toBe(PRODUCT_MASTER.STATUS.PUBLISHED)
            expect(query.where.category).toBeUndefined()
            expect(query.where.id[Op.in]).toEqual(['panel-1'])
            expect(query.include[0].as).toBe('AllowedProductEntries')
            expect(query.include[0].where).toEqual({
                ProjectId: 'project-1',
                selfCollectionEnabled: true,
            })
        })

        it('should throw when any product is not eligible for SELF_COLLECTION', async () => {
            ; (global as any).DB_PRIMARY = {
                ProductMaster: {
                    findAll: vi.fn().mockResolvedValue([
                        {
                            id: 'acc-1',
                            category: PRODUCT_MASTER.CATEGORY.ACCESSORY,
                        },
                    ]),
                },
                ProjectAllowedProduct: {},
            }

            await expect(
                validateProductsWithAllowed(
                    'project-1',
                    ['acc-1', 'acc-2'],
                    ORDER.FULFILLMENT_METHOD.SELF_COLLECTION
                )
            ).rejects.toThrow()
        })
    })

})
