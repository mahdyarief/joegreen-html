/**
 * OrderWeightHelper Unit Tests
 * Tests for weight calculation functions (pure math, no DB)
 */
import { describe, it, expect } from 'vitest'
import {
    calculatePanelWeight,
    calculateAccessoryWeight,
    calculateItemWeight,
    KG_PER_METRIC_TON,
    validateTruckCapacity,
} from '../../../../src/usecases/order/helpers/OrderWeightHelper'

describe('OrderWeightHelper', () => {
    // ============================================
    // PANEL WEIGHT CALCULATION
    // ============================================
    describe('calculatePanelWeight', () => {
        it('should calculate weight correctly for standard panel', () => {
            // Panel: 44.2 kg/m², 600mm width, 3000mm length, qty 10
            // Expected: 44.2 × 0.6 × 3.0 × 10 = 795.6 kg
            const weight = calculatePanelWeight(44.2, 600, 3000, 10)
            expect(weight).toBe(795.6)
        })

        it('should handle single panel quantity', () => {
            // 44.2 kg/m² × 0.6m × 1m × 1 = 26.52 kg
            const weight = calculatePanelWeight(44.2, 600, 1000, 1)
            expect(weight).toBe(26.52)
        })

        it('should round to 2 decimal places', () => {
            // 10.333... kg/m² × 0.5m × 1m × 1 = 5.1665 → 5.17
            const weight = calculatePanelWeight(10.333, 500, 1000, 1)
            expect(weight).toBe(5.17)
        })

        it('should handle floating point precision correctly (e.g. 7.2 instead of 7.1999...)', () => {
            // 44.2 * 0.6 * 2 * 1 = 53.04 (but sometimes floats drift)
            // Using a known value that causes float drift if possible, or just general trust in the round function
            // Let's use the one from the user report context if applicable, or generic.
            // 3.6 area * 2 = 7.2
            const weight = calculatePanelWeight(10, 600, 1200, 1) // 10 * 0.6 * 1.2 = 7.2
            expect(weight).toBe(7.2)
        })
    })

    // ============================================
    // ACCESSORY WEIGHT CALCULATION
    // ============================================
    describe('calculateAccessoryWeight', () => {
        it('should calculate weight correctly', () => {
            // 0.5 kg/unit × 100 = 50 kg
            const weight = calculateAccessoryWeight(0.5, 100)
            expect(weight).toBe(50)
        })

        it('should handle fractional weights', () => {
            // 0.25 kg/unit × 7 = 1.75 kg
            const weight = calculateAccessoryWeight(0.25, 7)
            expect(weight).toBe(1.75)
        })

        it('should round to 2 decimal places', () => {
            // 0.333 kg/unit × 3 = 0.999 → 1.00
            const weight = calculateAccessoryWeight(0.333, 3)
            expect(weight).toBe(1)
        })
    })

    // ============================================
    // CALCULATE ITEM WEIGHT (UNIFIED)
    // ============================================
    describe('calculateItemWeight', () => {
        it('should calculate PANEL weight with correct params', () => {
            const weight = calculateItemWeight('PANEL', 5, {
                dryWeightPerM2: 44.2,
                widthMm: 600,
                lengthMm: 2000,
            })
            // 44.2 × 0.6 × 2.0 × 5 = 265.2 kg
            expect(weight).toBe(265.2)
        })

        it('should calculate ACCESSORY weight with correct params', () => {
            const weight = calculateItemWeight('ACCESSORY', 20, {
                unitWeightKg: 0.5,
            })
            // 0.5 × 20 = 10 kg
            expect(weight).toBe(10)
        })

        it('should throw error when PANEL missing required data', () => {
            expect(() =>
                calculateItemWeight('PANEL', 1, {
                    dryWeightPerM2: 44.2,
                    // Missing widthMm and lengthMm
                })
            ).toThrow()
        })

        it('should throw error when ACCESSORY missing unitWeightKg', () => {
            expect(() =>
                calculateItemWeight('ACCESSORY', 1, {})
            ).toThrow()
        })
    })

    // ============================================
    // TRUCK CAPACITY VALIDATION
    // ============================================
    describe('validateTruckCapacity', () => {
        it('should use 1000 kilograms per metric ton', () => {
            expect(KG_PER_METRIC_TON).toBe(1000)
        })

        it('should pass when weight is under capacity', () => {
            // 5000 kg < 10 ton (10000 kg)
            expect(() => validateTruckCapacity(5000, 10, 0, 1)).not.toThrow()
        })

        it('should pass when weight equals capacity', () => {
            // 10000 kg = 10 ton
            expect(() => validateTruckCapacity(10000, 10, 0, 1)).not.toThrow()
        })

        it('should throw when weight exceeds capacity', () => {
            // 10001 kg > 10 ton
            expect(() => validateTruckCapacity(10001, 10, 0, 1)).toThrow()
        })

        it('should pass when weight is under upper tolerance bound', () => {
            // 32000 kg < 33 ton (30 + 3 tolerance)
            expect(() => validateTruckCapacity(32000, 30, 3, 1)).not.toThrow()
        })

        it('should pass when weight equals upper tolerance bound', () => {
            // 33000 kg = 33 ton (30 + 3 tolerance)
            expect(() => validateTruckCapacity(33000, 30, 3, 1)).not.toThrow()
        })

        it('should throw when weight exceeds upper tolerance bound', () => {
            // 33001 kg > 33 ton (30 + 3 tolerance)
            expect(() => validateTruckCapacity(33001, 30, 3, 1)).toThrow()
        })

        it('should pass when weight fits the aggregate capacity of multiple trucks', () => {
            // 112500.99 kg <= 140 ton ((30 + 5) * 4 trucks)
            expect(() => validateTruckCapacity(112500.99, 30, 5, 4)).not.toThrow()
        })

        it('should pass when weight equals the aggregate upper bound', () => {
            // 140000 kg = 140 ton ((30 + 5) * 4 trucks)
            expect(() => validateTruckCapacity(140000, 30, 5, 4)).not.toThrow()
        })

        it('should throw when weight exceeds the aggregate upper bound', () => {
            // 140000.01 kg > 140 ton ((30 + 5) * 4 trucks)
            expect(() => validateTruckCapacity(140000.01, 30, 5, 4)).toThrow()
        })
    })
})
