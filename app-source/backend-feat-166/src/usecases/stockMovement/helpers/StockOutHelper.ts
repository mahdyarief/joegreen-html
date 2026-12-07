import { Transaction } from 'sequelize'
import { QR_BUNDLE } from '../../../constants/AppConstants'

export type StockOutResultItem = {
    bundleId: string
    status: 'SUCCESS' | 'FAILED'
    reason?:
    | 'ORDER_NOT_ALLOWED'
    | 'BUNDLE_NOT_FOUND'
    | 'INVALID_BUNDLE_STATUS'
    | 'ITEM_NOT_IN_ORDER'
    | 'QTY_EXCEEDED'
    | 'SYSTEM_ERROR'
}

export interface StockOutResult {
    total: number
    successCount: number
    failedCount: number
    results: StockOutResultItem[]
}

/**
 * Build a normalized result entry for a bundle.
 *
 * @param bundleId - Bundle ID from input.
 * @param status - Result status for this bundle.
 * @param reason - Optional failure reason (only for FAILED).
 * @returns Normalized result item.
 */
export function buildResult(
    bundleId: string,
    status: StockOutResultItem['status'],
    reason?: StockOutResultItem['reason']
): StockOutResultItem {
    return reason ? { bundleId, status, reason } : { bundleId, status }
}

/**
 * Pre-validate bundles for existence and status (no lock).
 *
 * @param bundleIds - Bundle IDs from request payload.
 * @param bundleMap - Map of bundleId -> bundle row.
 * @param resultsMap - Accumulator for per-bundle results.
 */
export function preValidateBundles(
    bundleIds: string[],
    bundleMap: Map<string, any>,
    resultsMap: Map<string, StockOutResultItem>
): void {
    for (const bundleId of bundleIds) {
        const bundle = bundleMap.get(bundleId)
        if (!bundle) {
            resultsMap.set(bundleId, buildResult(bundleId, 'FAILED', 'BUNDLE_NOT_FOUND'))
            continue
        }
        if (!bundle.QrBatch?.ItemId) {
            resultsMap.set(bundleId, buildResult(bundleId, 'FAILED', 'SYSTEM_ERROR'))
            continue
        }
        if (bundle.status !== QR_BUNDLE.STATUS.IN_STOCK) {
            resultsMap.set(bundleId, buildResult(bundleId, 'FAILED', 'INVALID_BUNDLE_STATUS'))
        }
    }
}

/**
 * Lock and validate bundle rows within a transaction.
 *
 * @param params - Parameter object.
 * @param params.QrBundle - QrBundle model.
 * @param params.transaction - Active transaction instance.
 * @param params.bundleIds - Bundle IDs to lock.
 * @param params.resultsMap - Accumulator for per-bundle results.
 * @returns Array of locked bundles that remain valid (IN_STOCK).
 */
export async function lockAndValidateBundles(params: {
    QrBundle: any
    transaction: Transaction
    bundleIds: string[]
    resultsMap: Map<string, StockOutResultItem>
}): Promise<any[]> {
    const { QrBundle, transaction, bundleIds, resultsMap } = params

    const lockedBundles = await QrBundle.findAll({
        where: { id: bundleIds },
        attributes: ['id', 'QrBatchId', 'piecesCount', 'status'],
        order: [['id', 'ASC']],
        transaction,
        lock: transaction.LOCK.UPDATE,
    })

    const lockedMap = new Map<string, any>()
    for (const b of lockedBundles) {
        lockedMap.set(b.id, b)
    }

    const validBundles: any[] = []
    for (const bundleId of bundleIds) {
        if (resultsMap.has(bundleId)) continue
        const locked = lockedMap.get(bundleId)
        if (!locked) {
            resultsMap.set(bundleId, buildResult(bundleId, 'FAILED', 'BUNDLE_NOT_FOUND'))
            continue
        }
        if (locked.status !== QR_BUNDLE.STATUS.IN_STOCK) {
            resultsMap.set(bundleId, buildResult(bundleId, 'FAILED', 'INVALID_BUNDLE_STATUS'))
            continue
        }
        validBundles.push(locked)
    }

    return validBundles
}
