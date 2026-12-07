/**
 * OrderWeightHelper - DRY weight calculation functions for Create & Update Order
 */
import { badRequest } from '../../../helpers/ErrorHelper'
import { PRODUCT_MASTER } from '../../../constants/AppConstants'

export const KG_PER_METRIC_TON = 1000

/**
 * Calculate panel weight in KG
 * Formula: dryWeightPerM2 × (widthMm / 1000) × (lengthMm / 1000) × quantity
 */
export function calculatePanelWeight(
    dryWeightPerM2: number,
    widthMm: number,
    lengthMm: number,
    quantity: number
): number {
    const widthM = widthMm / 1000
    const lengthM = lengthMm / 1000
    const weight = dryWeightPerM2 * widthM * lengthM * quantity

    // Round to 2 decimal places
    return Math.round(weight * 100) / 100
}

/**
 * Calculate accessory weight in KG
 * Formula: unitWeightKg × quantity
 */
export function calculateAccessoryWeight(
    unitWeightKg: number,
    quantity: number
): number {
    const weight = unitWeightKg * quantity

    // Round to 2 decimal places
    return Math.round(weight * 100) / 100
}

/**
 * Calculate item weight based on category
 */
export function calculateItemWeight(
    category: string,
    quantity: number,
    options: {
        // Panel
        dryWeightPerM2?: number
        widthMm?: number
        lengthMm?: number
        // Accessory
        unitWeightKg?: number
    }
): number {
    if (category === PRODUCT_MASTER.CATEGORY.PANEL) {
        if (!options.dryWeightPerM2 || !options.widthMm || !options.lengthMm) {
            throw badRequest('PanelWeightDataMissing')
        }
        return calculatePanelWeight(
            options.dryWeightPerM2,
            options.widthMm,
            options.lengthMm,
            quantity
        )
    } else {
        if (!options.unitWeightKg) {
            throw badRequest('AccessoryWeightDataMissing')
        }
        return calculateAccessoryWeight(options.unitWeightKg, quantity)
    }
}

/**
 * Validate total weight does not exceed the aggregate truck upper tolerance bound.
 * @param totalWeightKg Total weight in KG
 * @param maxLoadTon Truck max load in TON
 * @param aboveToleranceTon Allowed upper tolerance in TON
 * @param truckCount Number of trucks assigned to the order
 */
export function validateTruckCapacity(
    totalWeightKg: number,
    maxLoadTon: number,
    aboveToleranceTon: number,
    truckCount: number
) {
    const maxLoadKg =
        (maxLoadTon + aboveToleranceTon) * truckCount * KG_PER_METRIC_TON

    if (totalWeightKg > maxLoadKg) {
        throw badRequest('OrderExceedsTruckCapacity')
    }
}
