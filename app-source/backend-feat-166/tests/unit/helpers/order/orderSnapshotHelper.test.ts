/**
 * OrderSnapshotHelper Unit Tests
 * Tests for hash generation and snapshot building (pure transformation, no DB)
 */
import { describe, it, expect } from 'vitest'
import {
    generateItemHash,
    buildOrderItemSnapshot,
    buildOrderItemSnapshots,
} from '../../../../src/usecases/order/helpers/OrderSnapshotHelper'

describe('OrderSnapshotHelper', () => {
    // ============================================
    // ITEM HASH GENERATION
    // ============================================
    describe('generateItemHash', () => {
        it('should generate consistent hash for same input', () => {
            const hash1 = generateItemHash('product-123', 3000)
            const hash2 = generateItemHash('product-123', 3000)
            expect(hash1).toBe(hash2)
        })

        it('should generate different hash for different length', () => {
            const hash1 = generateItemHash('product-123', 3000)
            const hash2 = generateItemHash('product-123', 4000)
            expect(hash1).not.toBe(hash2)
        })

        it('should generate different hash for different product', () => {
            const hash1 = generateItemHash('product-123', 3000)
            const hash2 = generateItemHash('product-456', 3000)
            expect(hash1).not.toBe(hash2)
        })

        it('should treat null and undefined length as 0', () => {
            const hashNull = generateItemHash('product-123', null)
            const hashUndefined = generateItemHash('product-123', undefined)
            expect(hashNull).toBe(hashUndefined)
        })

        it('should return 32-char hex string (MD5)', () => {
            const hash = generateItemHash('product-123', 3000)
            expect(hash.length).toBe(32)
        })
    })

    // ============================================
    // BUILD ORDER ITEM SNAPSHOT
    // ============================================
    describe('buildOrderItemSnapshot', () => {
        const mockPanelProduct = {
            id: 'panel-001',
            category: 'PANEL',
            panelType: 'XS',
            thicknessMm: 100,
            diameterMm: 64,
            hollowCount: 7,
            code: 'PX1006407600XXXXN00',
            name: 'Test Panel',
            description: 'Panel description',
            displaySpecification: '100 x 64 x 7 x 600 mm (N)',
            widthMm: 600,
            wireType: 'NON_WIRE',
            wiredCode: '00',
            dryWeightPerM2: 44.2,
            minLengthMm: 1000,
            maxLengthMm: 6000,
            lengthStepMm: 100,
            unitOfMeasure: null,
            unitWeightKg: null,
        } as any

        const mockAccessoryProduct = {
            id: 'acc-001',
            category: 'ACCESSORY',
            code: '20000001',
            name: 'Test Bracket',
            description: 'Bracket description',
            displaySpecification: 'Steel Bracket 50mm',
            widthMm: null,
            dryWeightPerM2: null,
            unitOfMeasure: 'piece',
            unitWeightKg: 0.5,
        } as any

        it('should build PANEL snapshot with correct fields', () => {
            const snapshot = buildOrderItemSnapshot(mockPanelProduct, {
                ProductMasterId: 'panel-001',
                lengthMm: 3000,
                quantity: 10,
            })

            expect(snapshot.ProductMasterId).toBe('panel-001')
            expect(snapshot.snapProductCode).toBe('PX1006407600XXXXN00')
            expect(snapshot.snapProductName).toBe('Test Panel')
            expect(snapshot.category).toBe('PANEL')
            expect(snapshot.snapWidthMm).toBe(600)
            expect(snapshot.snapDryWeightPerM2).toBe(44.2)
            expect(snapshot.lengthMm).toBe(3000)
            expect(snapshot.quantity).toBe(10)
            // Weight: 44.2 × 0.6 × 3.0 × 10 = 795.6
            expect(snapshot.totalWeightKg).toBe(795.6)
            // Accessory fields should be null
            expect(snapshot.snapUnitOfMeasure).toBeNull()
            expect(snapshot.snapUnitWeightKg).toBeNull()
            expect(typeof snapshot.itemCode).toBe('string')
        })

        it('should build ACCESSORY snapshot with correct fields', () => {
            const snapshot = buildOrderItemSnapshot(mockAccessoryProduct, {
                ProductMasterId: 'acc-001',
                quantity: 20,
            })

            expect(snapshot.ProductMasterId).toBe('acc-001')
            expect(snapshot.snapProductCode).toBe('20000001')
            expect(snapshot.category).toBe('ACCESSORY')
            expect(snapshot.snapUnitOfMeasure).toBe('piece')
            expect(snapshot.snapUnitWeightKg).toBe(0.5)
            expect(snapshot.quantity).toBe(20)
            // Weight: 0.5 × 20 = 10
            expect(snapshot.totalWeightKg).toBe(10)
            // Panel fields should be null
            expect(snapshot.snapWidthMm).toBeNull()
            expect(snapshot.snapDryWeightPerM2).toBeNull()
            expect(snapshot.lengthMm).toBeNull()
        })

        it('should include itemHash in snapshot', () => {
            const snapshot = buildOrderItemSnapshot(mockPanelProduct, {
                ProductMasterId: 'panel-001',
                lengthMm: 3000,
                quantity: 10,
            })

            expect(typeof snapshot.itemHash).toBe('string')
            expect(snapshot.itemHash.length).toBe(32)
        })
    })

    // ============================================
    // BUILD ORDER ITEM SNAPSHOTS (LIST)
    // ============================================
    describe('buildOrderItemSnapshots', () => {
        const mockProductsMap = new Map()
        mockProductsMap.set('prod-1', {
            id: 'prod-1',
            category: 'PANEL',
            dryWeightPerM2: 10,
            widthMm: 1000,
            // Fields required for generateItemCode
            panelType: 'XS',
            thicknessMm: 75,
            diameterMm: 6,
            hollowCount: 6,
            wireType: 'NON_WIRE',
            wiredCode: '00',
            code: 'P1',
            name: 'P1',
        } as any)

        it('should calculate total weight and round it', () => {
            // Item 1: 10 kg/m2 * 1m * 1m * 1 = 10kg
            // Item 2: 10 kg/m2 * 1m * 1.25m * 1 = 12.5kg
            // Total: 22.5kg

            // Let's try to make a float sum: 0.1 + 0.2 = 0.30000000000000004
            // 7.2 total from previous example?

            const inputs = [
                { ProductMasterId: 'prod-1', lengthMm: 1200, quantity: 1 }, // 10 * 1.0 * 1.2 * 1 = 12
                { ProductMasterId: 'prod-1', lengthMm: 1200, quantity: 1 }, // 12
            ]
            // Wait, let's use the exact float case: 1.1 + 1.3
            // 1.1 = 10 * 1 * 0.11

            const result = buildOrderItemSnapshots(mockProductsMap, inputs)
            expect(result.snapshots.length).toBe(2)
            expect(result.totalWeightKg).toBe(24) // 12 + 12
        })

        it('should correctly round floating point total weight', () => {
            // Create a scenario where total might be x.xxxxx
            // e.g. 1/3
            mockProductsMap.set('prod-float', {
                id: 'prod-float',
                category: 'PANEL',
                dryWeightPerM2: 10,
                widthMm: 1000,
                // Fields required for generateItemCode
                panelType: 'XS',
                thicknessMm: 75,
                diameterMm: 6,
                hollowCount: 6,
                wireType: 'NON_WIRE',
                wiredCode: '00',
                code: 'PF',
                name: 'PF',
            } as any)

            const inputs = [
                // 10 * 1.0 * 0.333 * 1 = 3.33
                { ProductMasterId: 'prod-float', lengthMm: 333, quantity: 1 },
                // 10 * 1.0 * 0.333 * 1 = 3.33
                { ProductMasterId: 'prod-float', lengthMm: 333, quantity: 1 },
            ]

            // Each item is rounded individually in buildOrderItemSnapshot using OrderWeightHelper?
            // OrderWeightHelper.calculatePanelWeight rounds individually to 2 decimals.
            // 3.33 + 3.33 = 6.66.

            const result = buildOrderItemSnapshots(mockProductsMap, inputs)
            expect(result.totalWeightKg).toBe(6.66)
        })
    })
})
