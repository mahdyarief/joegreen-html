export type StockMovementBatchGroup = {
    batchCode: string
    bundles: any[]
    pieces: number
}

/**
 * Group bundle IDs by ItemId using preloaded QrBatch relation.
 *
 * @param bundles - Preloaded bundle rows with `QrBatch` included.
 * @returns Map of `ItemId -> bundleIds`.
 */
export function groupBundleIdsByItemId(bundles: any[]): Map<string, string[]> {
    const groups = new Map<string, string[]>()
    for (const bundle of bundles) {
        const itemId = bundle.QrBatch?.ItemId
        if (!itemId) continue
        if (!groups.has(itemId)) groups.set(itemId, [])
        groups.get(itemId)!.push(bundle.id)
    }
    return groups
}

/**
 * Build a bundle map indexed by bundle ID.
 *
 * @param bundles - Preloaded bundle rows.
 * @returns Map of `bundleId -> bundleRow`.
 */
export function createBundleMap(bundles: any[]): Map<string, any> {
    const bundleMap = new Map<string, any>()
    for (const bundle of bundles) {
        bundleMap.set(bundle.id, bundle)
    }
    return bundleMap
}

/**
 * Group valid bundles by batch to build per-batch movement summaries.
 *
 * @param bundles - Valid bundles for stock movement.
 * @param bundleMap - Preloaded bundle map (`bundleId -> bundle with QrBatch`).
 * @returns Map of `batchId -> { batchCode, bundles, pieces }`.
 */
export function groupBundlesByBatch(
    bundles: any[],
    bundleMap: Map<string, any>
): Map<string, StockMovementBatchGroup> {
    const batchGroups = new Map<string, StockMovementBatchGroup>()
    for (const bundle of bundles) {
        const preloaded = bundleMap.get(bundle.id)
        const batch = preloaded?.QrBatch
        const batchId = bundle.QrBatchId
        const batchCode = batch?.batchCode || ''
        if (!batchGroups.has(batchId)) {
            batchGroups.set(batchId, { batchCode, bundles: [], pieces: 0 })
        }
        const group = batchGroups.get(batchId)!
        group.bundles.push(bundle)
        group.pieces += bundle.piecesCount
    }
    return batchGroups
}

/**
 * Build stock movement summary output from result map.
 *
 * @param params - Summary builder parameters.
 * @param params.bundleIds - Input bundle IDs in original request order.
 * @param params.resultsMap - Result accumulator map.
 * @param params.fallback - Fallback builder when a bundle has no explicit result.
 * @returns Stock movement summary object.
 */
export function buildStockMovementSummaryResult<T extends { status: 'SUCCESS' | 'FAILED' }>(params: {
    bundleIds: string[]
    resultsMap: Map<string, T>
    fallback: (bundleId: string) => T
}) {
    const { bundleIds, resultsMap, fallback } = params

    const results = bundleIds.map((id) => {
        return resultsMap.get(id) || fallback(id)
    })

    const successCount = results.filter((r) => r.status === 'SUCCESS').length
    const failedCount = results.length - successCount

    return {
        total: results.length,
        successCount,
        failedCount,
        results,
    }
}
