/**
 * StockInUseCase - Stock in bundles (QR-based) with per-item transactions
 */
import { Transaction } from 'sequelize'
import { allocateStockMovementCodes } from './helpers/StockMovementCodeHelper'
import { nowSg } from '../../helpers/TimeHelper'
import config from '../../config/AllConfig'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { StockInSchema, StockInDto } from '../../schemas/StockMovementSchema'
import { STOCK_MOVEMENT, QR_BUNDLE } from '../../constants/AppConstants'
import {
    buildStockMovementSummaryResult,
    createBundleMap,
    groupBundleIdsByItemId,
    groupBundlesByBatch,
} from './helpers/StockMovementHelpers'
import {
    ensureStockMovementBcProductionEntryOutbox,
    StockMovementProductionEntrySnapshot,
} from './helpers/StockMovementBcProductionEntryOutboxHelper'

type StockInResultItem = {
    bundleId: string
    status: 'SUCCESS' | 'FAILED'
    reason?:
    | 'ALREADY_IN_STOCK'
    | 'INVALID_STATUS'
    | 'NOT_FOUND'
    | 'BC_MAPPING_INCOMPLETE'
    | 'BC_PC_UOM_MISSING'
    | 'SYSTEM_ERROR'
}

type StockInBatchProductionEntrySnapshot = Omit<
    StockMovementProductionEntrySnapshot,
    'stockMovementId' | 'outputQuantity2nd'
>

type BcProductionOutputMappingState = 'LEGACY' | 'BC_COMPLETE' | 'BC_PARTIAL'

interface StockInResult {
    total: number
    successCount: number
    failedCount: number
    results: StockInResultItem[]
}

/** Input boundary that keeps authenticated metadata separate from client data. */
interface StockInParams {
    data: unknown
    CreatedByAccountId: string
}

function hasValue(value: unknown): boolean {
    if (value == null) return false
    if (typeof value === 'string') return value.trim().length > 0
    return true
}

class StockInFailure extends Error {
    constructor(readonly reason: NonNullable<StockInResultItem['reason']>) {
        super(reason)
    }
}

/**
 * Classify a QR Batch for Production Output passive mode.
 *
 * Legacy batches have no BC mapping and are allowed to stock in without outbox.
 * Complete BC batches may create a Production Entry outbox when the feature flag
 * is enabled. Partial mappings are invalid because they are ambiguous to audit.
 *
 * @param batch - QR Batch row with BC snapshot columns.
 * @returns Production Output mapping state.
 */
function classifyBcProductionOutputMapping(batch: any): BcProductionOutputMappingState {
    const requiredValues = [
        batch?.BcReleasedProdOrderLineId,
        batch?.bcProdOrderNo,
        batch?.bcProdOrderLineNo,
        batch?.bcItemNo,
        batch?.bcUom,
        batch?.bcActualResourceCode,
    ]

    const presentCount = requiredValues.filter(hasValue).length
    if (presentCount === 0) return 'LEGACY'
    if (presentCount === requiredValues.length) return 'BC_COMPLETE'
    return 'BC_PARTIAL'
}

/**
 * Build a normalized result entry for a bundle.
 *
 * @param bundleId - Bundle ID
 * @param status - Result status (SUCCESS/FAILED)
 * @param reason - Optional failure reason
 */
function buildResult(
    bundleId: string,
    status: StockInResultItem['status'],
    reason?: StockInResultItem['reason']
): StockInResultItem {
    return reason ? { bundleId, status, reason } : { bundleId, status }
}

/**
 * Decide failure reason based on current bundle status.
 *
 * @param status - Current bundle status value
 * @returns Failure reason string
 */
function resolveStatusFailure(status: string): StockInResultItem['reason'] {
    if (status === QR_BUNDLE.STATUS.IN_STOCK) return 'ALREADY_IN_STOCK'
    if (isStockInEligibleStatus(status)) return 'SYSTEM_ERROR'
    return 'INVALID_STATUS'
}

function isStockInEligibleStatus(status: string): boolean {
    return status === QR_BUNDLE.STATUS.QR_GENERATED || status === QR_BUNDLE.STATUS.STOCK_OUT
}

/**
 * Pre-validate bundles for existence and stock-in eligibility (no lock).
 *
 * @param bundleIds - Bundle IDs from request payload.
 * @param bundleMap - Preloaded bundle map (id -> bundle with QrBatch).
 * @param resultsMap - Mutable per-bundle result accumulator.
 * @returns void
 */
function preValidateBundles(
    bundleIds: string[],
    bundleMap: Map<string, any>,
    resultsMap: Map<string, StockInResultItem>
): void {
    for (const bundleId of bundleIds) {
        const bundle = bundleMap.get(bundleId)
        if (!bundle) {
            resultsMap.set(bundleId, buildResult(bundleId, 'FAILED', 'NOT_FOUND'))
            continue
        }

        const batch = bundle.QrBatch
        if (!batch?.ItemId) {
            resultsMap.set(bundleId, buildResult(bundleId, 'FAILED', 'SYSTEM_ERROR'))
            continue
        }

        if (bundle.status === QR_BUNDLE.STATUS.IN_STOCK) {
            resultsMap.set(bundleId, buildResult(bundleId, 'FAILED', 'ALREADY_IN_STOCK'))
            continue
        }

        if (!isStockInEligibleStatus(bundle.status)) {
            resultsMap.set(bundleId, buildResult(bundleId, 'FAILED', 'INVALID_STATUS'))
        }
    }
}

/**
 * Lock and validate bundle rows within a transaction.
 *
 * @param params.QrBundle - QrBundle model
 * @param params.transaction - Active transaction
 * @param params.bundleIds - Bundle IDs to lock
 * @param params.resultsMap - Accumulator for per-bundle results
 * @returns Array of valid locked bundles
 */
async function lockAndValidateBundles(params: {
    QrBundle: any
    transaction: Transaction
    bundleIds: string[]
    resultsMap: Map<string, StockInResultItem>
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
        if (resultsMap.has(bundleId)) {
            continue
        }
        const locked = lockedMap.get(bundleId)
        if (!locked) {
            resultsMap.set(bundleId, buildResult(bundleId, 'FAILED', 'NOT_FOUND'))
            continue
        }
        if (!isStockInEligibleStatus(locked.status)) {
            resultsMap.set(
                bundleId,
                buildResult(bundleId, 'FAILED', resolveStatusFailure(locked.status))
            )
            continue
        }
        validBundles.push(locked)
    }

    return validBundles
}

/**
 * Load optional BC mapping snapshots for all touched QR batches.
 *
 * The Stock In request only sends bundle IDs. This function resolves the stored QR Batch
 * mapping in bulk. Legacy batches return no snapshot and still stock in normally. Complete
 * BC batches create snapshots only when Production Output push is enabled. Partial BC
 * mappings are rejected because they indicate incomplete/corrupt mapping data.
 *
 * @param params.batchIds - QR Batch IDs from locked bundles.
 * @param params.QrBatch - QrBatch model.
 * @param params.BcItemUom - BC Item UOM model.
 * @param params.productionOutputPushEnabled - Whether Stock In should create BC outbox snapshots.
 * @param params.transaction - Active transaction.
 * @returns Snapshot map keyed by QR Batch ID.
 */
async function loadAndValidateBatchProductionEntrySnapshots(params: {
    batchIds: string[]
    QrBatch: any
    BcItemUom: any
    productionOutputPushEnabled: boolean
    transaction: Transaction
}): Promise<Map<string, StockInBatchProductionEntrySnapshot>> {
    const {
        batchIds,
        QrBatch,
        BcItemUom,
        productionOutputPushEnabled,
        transaction,
    } = params
    const uniqueBatchIds = Array.from(new Set(batchIds))

    // Step 1: lock QR Batch rows so their BC mapping cannot change during Stock In.
    const batches = await QrBatch.findAll({
        where: { id: uniqueBatchIds },
        attributes: [
            'id',
            'batchCode',
            'BcReleasedProdOrderLineId',
            'bcProdOrderNo',
            'bcProdOrderLineNo',
            'bcItemNo',
            'bcUom',
            'bcUom2nd',
            'bcActualResourceCode',
        ],
        transaction,
        lock: transaction.LOCK.UPDATE,
    })

    const batchMap = new Map<string, any>()
    const itemNos: string[] = []
    const bcCompleteBatches: any[] = []
    const snapshots = new Map<string, StockInBatchProductionEntrySnapshot>()

    // Step 2: classify each batch once. Legacy batches continue without outbox.
    for (const batch of batches) {
        batchMap.set(batch.id, batch)

        const mappingState = classifyBcProductionOutputMapping(batch)
        // TEST ONLY: uncomment to simulate incomplete BC production mapping for one batch.
        // if (batch.batchCode === 'BATCH-26080003') {
        //     throw new StockInFailure('BC_MAPPING_INCOMPLETE')
        // }

        if (mappingState === 'BC_PARTIAL') {
            throw new StockInFailure('BC_MAPPING_INCOMPLETE')
        }

        if (mappingState === 'BC_COMPLETE') {
            bcCompleteBatches.push(batch)
            itemNos.push(batch.bcItemNo)
        }
    }

    for (const batchId of uniqueBatchIds) {
        if (!batchMap.has(batchId)) {
            throw new StockInFailure('BC_MAPPING_INCOMPLETE')
        }
    }

    if (!productionOutputPushEnabled || bcCompleteBatches.length === 0) {
        return snapshots
    }

    // Step 3: load PC conversion rows in one query for BC-complete batches only.
    const uoms = itemNos.length > 0
        ? await BcItemUom.findAll({
            where: {
                itemNo: Array.from(new Set(itemNos)),
                code: 'PC',
            },
            attributes: ['itemNo', 'code', 'qtyPerUOM'],
            transaction,
        })
        : []
    const pcUomMap = new Map<string, any>()
    for (const uom of uoms) {
        pcUomMap.set(uom.itemNo, uom)
    }

    // Step 4: validate conversion and build snapshots for BC Production Entry outbox.
    for (const batch of bcCompleteBatches) {
        // TEST ONLY: uncomment to simulate missing PC UOM setup for one batch.
        // if (batch.batchCode === 'BATCH-26080003') {
        //     throw new StockInFailure('BC_PC_UOM_MISSING')
        // }

        const pcUom = pcUomMap.get(batch.bcItemNo)
        const pcQtyPerUom = Number(pcUom?.qtyPerUOM)
        if (!Number.isFinite(pcQtyPerUom) || pcQtyPerUom <= 0) {
            throw new StockInFailure('BC_PC_UOM_MISSING')
        }

        snapshots.set(batch.id, {
            batchId: batch.id,
            orderNo: batch.bcProdOrderNo,
            documentNo: batch.bcProdOrderNo,
            itemNo: batch.bcItemNo,
            orderLineNo: Number(batch.bcProdOrderLineNo),
            uom2nd: batch.bcUom2nd || 'PC',
            unitOfMeasureCode: batch.bcUom,
            pcQtyPerUom,
            actualResourceCode: batch.bcActualResourceCode,
        })
    }

    return snapshots
}

/**
 * Create stock movement summaries and bundle details, and update item stock.
 *
 * @param params.itemId - Item ID
 * @param params.item - Locked Item model instance
 * @param params.CreatedByAccountId - Authenticated account creating the movements
 * @param params.batchEntries - Grouped batches with bundle lists
 * @param params.batchProductionEntrySnapshots - Optional BC snapshots keyed by QR Batch ID.
 * @param params.StockMovement - StockMovement model
 * @param params.StockMovementBundle - StockMovementBundle model
 * @param params.transaction - Active transaction
 * @returns Updated stock quantity after processing all batch entries
 */
async function applyStockMovements(params: {
    itemId: string
    item: any
    CreatedByAccountId: string
    batchEntries: Array<[string, { batchCode: string; bundles: any[]; pieces: number }]>
    batchProductionEntrySnapshots: Map<string, StockInBatchProductionEntrySnapshot>
    StockMovement: any
    StockMovementBundle: any
    transaction: Transaction
}): Promise<number> {
    const {
        itemId,
        item,
        CreatedByAccountId,
        batchEntries,
        batchProductionEntrySnapshots,
        StockMovement,
        StockMovementBundle,
        transaction,
    } = params

    let currentQty = Number(item.stockPcs)
    const movementCreatedAt = nowSg()
    const movementCodes = await allocateStockMovementCodes(batchEntries.length, transaction, movementCreatedAt)
    let movementIndex = 0

    // Step 1: create one Stock Movement per QR Batch group to preserve batch-level traceability.
    for (const [batchId, group] of batchEntries) {
        const productionEntrySnapshot = batchProductionEntrySnapshots.get(batchId)
        const qtyBefore = currentQty
        const qtyAfter = qtyBefore + group.pieces

        const movement = await StockMovement.create(
            {
                ItemId: itemId,
                movementCode: movementCodes[movementIndex++],
                createdAt: movementCreatedAt,
                CreatedByAccountId,
                movementType: STOCK_MOVEMENT.TYPE.IN,
                qty: group.pieces,
                qtyBefore,
                qtyAfter,
                refType: STOCK_MOVEMENT.REF_TYPE.BATCH,
                refId: batchId,
                refCode: group.batchCode,
            },
            { transaction }
        )

        const movementBundles = group.bundles.map((bundle) => ({
            StockMovementId: movement.id,
            BundleId: bundle.id,
            piecesCount: bundle.piecesCount,
        }))

        await StockMovementBundle.bulkCreate(movementBundles, { transaction })

        // Step 2: create Production Entry outbox only for BC-complete batches when enabled.
        // Legacy/non-BC batches intentionally stock in without BC side effects.
        if (productionEntrySnapshot) {
            await ensureStockMovementBcProductionEntryOutbox({
                ItemId: itemId,
                snapshot: {
                    ...productionEntrySnapshot,
                    stockMovementId: Number(movement.id),
                    outputQuantity2nd: group.pieces,
                },
                transaction,
            })
        }

        currentQty = qtyAfter
    }

    await item.update({ stockPcs: currentQty }, { transaction })
    return currentQty
}

/**
 * Use case for QR bundle Stock In and BC Production Entry outbox creation.
 */
export class StockInUseCase {
    /**
     * Stock in bundles by QR scanning results.
     * - Transaction boundary: per ItemId
     * - Locks: item and bundle rows only
     * - Legacy/non-BC QR batches stock in without BC outbox
     * - BC Production Entry outbox is created only when BC_PRODUCTION_OUTPUT_PUSH_ENABLED=true
     *
     * @param params - Request data and authenticated creator account ID.
     * @returns Summary result with per-bundle outcomes
     */
    async execute(params: StockInParams): Promise<StockInResult> {
        // Step 1: validate request payload.
        const dto = validateAllOrThrow(StockInSchema, params.data) as StockInDto

        const {
            QrBundle,
            QrBatch,
            BcItemUom,
            Item,
            StockMovement,
            StockMovementBundle,
            sequelize,
        } = DB_PRIMARY

        // Step 2: load bundles with batch info for cheap pre-validation.
        const bundles = await QrBundle.findAll({
            where: { id: dto.bundleIds },
            attributes: ['id', 'QrBatchId', 'piecesCount', 'status'],
            include: [
                {
                    model: QrBatch,
                    as: 'QrBatch',
                    attributes: [
                        'id',
                        'batchCode',
                        'ItemId',
                        'BcReleasedProdOrderLineId',
                        'bcProdOrderNo',
                        'bcProdOrderLineNo',
                        'bcItemNo',
                        'bcUom',
                        'bcActualResourceCode',
                    ],
                },
            ],
        })

        const bundleMap = createBundleMap(bundles)

        const resultsMap = new Map<string, StockInResultItem>()
        const groups = groupBundleIdsByItemId(bundles)

        // Step 3: pre-validate existence and status without row locks.
        preValidateBundles(dto.bundleIds, bundleMap, resultsMap)

        // Step 4: process per ItemId so item stock row locks stay narrow.
        for (const [itemId, bundleIds] of groups.entries()) {
            try {
                await sequelize.transaction(async (transaction: Transaction) => {
                    // Step 4a: lock item row before calculating stock before/after.
                    const item = await Item.findByPk(itemId, {
                        transaction,
                        lock: transaction.LOCK.UPDATE,
                    })

                    if (!item) {
                        for (const bundleId of bundleIds) {
                            if (!resultsMap.has(bundleId)) {
                                resultsMap.set(bundleId, buildResult(bundleId, 'FAILED', 'SYSTEM_ERROR'))
                            }
                        }
                        return
                    }

                    // Step 4b: lock bundle rows and re-check status inside the transaction.
                    const validBundles = await lockAndValidateBundles({
                        QrBundle,
                        transaction,
                        bundleIds,
                        resultsMap,
                    })

                    if (validBundles.length === 0) {
                        return
                    }

                    // Step 4c: resolve BC Production Entry snapshots and group bundles by batch.
                    const batchProductionEntrySnapshots = await loadAndValidateBatchProductionEntrySnapshots({
                        batchIds: validBundles.map((bundle) => bundle.QrBatchId),
                        QrBatch,
                        BcItemUom,
                        productionOutputPushEnabled: config.env.BC_PRODUCTION_OUTPUT_PUSH_ENABLED,
                        transaction,
                    })
                    const batchGroups = groupBundlesByBatch(validBundles, bundleMap)
                    const batchEntries = Array.from(batchGroups.entries()).sort((a, b) => {
                        return a[1].batchCode.localeCompare(b[1].batchCode)
                    })

                    // Step 4d: update item stock, create movement logs, and create BC outbox rows.
                    await applyStockMovements({
                        itemId,
                        item,
                        CreatedByAccountId: params.CreatedByAccountId,
                        batchEntries,
                        batchProductionEntrySnapshots,
                        StockMovement,
                        StockMovementBundle,
                        transaction,
                    })

                    // Step 4e: mark only successfully processed bundles as in stock.
                    await QrBundle.update(
                        { status: QR_BUNDLE.STATUS.IN_STOCK },
                        { where: { id: validBundles.map((b) => b.id) }, transaction }
                    )

                    for (const bundle of validBundles) {
                        resultsMap.set(bundle.id, buildResult(bundle.id, 'SUCCESS'))
                    }
                })
            } catch (error) {
                const reason = error instanceof StockInFailure
                    ? error.reason
                    : 'SYSTEM_ERROR'

                for (const bundleId of bundleIds) {
                    if (!resultsMap.has(bundleId)) {
                        resultsMap.set(bundleId, buildResult(bundleId, 'FAILED', reason))
                    }
                }
            }
        }

        return buildStockMovementSummaryResult({
            bundleIds: dto.bundleIds,
            resultsMap,
            fallback: (id) => buildResult(id, 'FAILED', 'SYSTEM_ERROR'),
        })
    }
}

export const stockInUseCase = new StockInUseCase()
