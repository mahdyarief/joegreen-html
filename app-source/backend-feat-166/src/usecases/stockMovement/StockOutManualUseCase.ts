/**
 * StockOutManualUseCase - Stock out bundles without order linkage (manual log)
 */
import { Transaction } from 'sequelize'
import { allocateStockMovementCodes } from './helpers/StockMovementCodeHelper'
import { nowSg } from '../../helpers/TimeHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { StockOutManualSchema, StockOutManualDto } from '../../schemas/StockMovementSchema'
import { QR_BUNDLE, STOCK_MOVEMENT } from '../../constants/AppConstants'
import {
    buildStockMovementSummaryResult,
    createBundleMap,
    groupBundleIdsByItemId,
    groupBundlesByBatch,
} from './helpers/StockMovementHelpers'
import {
    buildResult,
    lockAndValidateBundles,
    preValidateBundles,
    StockOutResult,
    StockOutResultItem,
} from './helpers/StockOutHelper'

/** Input boundary that keeps authenticated metadata separate from client data. */
interface StockOutManualParams {
    data: unknown
    CreatedByAccountId: string
}

/**
 * Apply stock movement updates per batch for one item within a single transaction.
 *
 * Behavior:
 * - Creates one `tb_stock_movement` summary row per batch.
 * - Creates `tb_stock_movement_bundle` detail rows per bundle.
 * - Updates item cached stock at the end using running quantity.
 *
 * @param params - Function parameters.
 * @param params.itemId - Target item ID.
 * @param params.item - Locked item model instance.
 * @param params.CreatedByAccountId - Authenticated account creating the movements.
 * @param params.batchEntries - Ordered batch groups to process.
 * @param params.StockMovement - Sequelize StockMovement model.
 * @param params.StockMovementBundle - Sequelize StockMovementBundle model.
 * @param params.transaction - Active Sequelize transaction.
 * @returns Final item stock quantity after all batch reductions are applied.
 */
async function applyStockMovements(params: {
    itemId: string
    item: any
    CreatedByAccountId: string
    batchEntries: Array<[string, { batchCode: string; bundles: any[]; pieces: number }]>
    StockMovement: any
    StockMovementBundle: any
    transaction: Transaction
}): Promise<number> {
    const {
        itemId,
        item,
        CreatedByAccountId,
        batchEntries,
        StockMovement,
        StockMovementBundle,
        transaction,
    } = params

    let currentQty = Number(item.stockPcs)
    const movementCreatedAt = nowSg()
    const movementCodes = await allocateStockMovementCodes(batchEntries.length, transaction, movementCreatedAt)
    let movementIndex = 0

    for (const [batchId, group] of batchEntries) {
        const qtyBefore = currentQty
        const qtyAfter = qtyBefore - group.pieces

        const movement = await StockMovement.create(
            {
                ItemId: itemId,
                movementCode: movementCodes[movementIndex++],
                createdAt: movementCreatedAt,
                CreatedByAccountId,
                movementType: STOCK_MOVEMENT.TYPE.OUT,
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

        currentQty = qtyAfter
    }

    await item.update({ stockPcs: currentQty }, { transaction })
    return currentQty
}

export class StockOutManualUseCase {
    /**
     * Stock out bundles by QR scanning (manual).
     * - Transaction boundary: per ItemId
     * - Locks: item and bundle rows only
     *
     * @param params - Request data and authenticated creator account ID.
     * @returns Stock-out manual summary with total/success/failed counts and per-bundle result details.
     */
    async execute(params: StockOutManualParams): Promise<StockOutResult> {
        // 1) Validate input
        const dto = validateAllOrThrow(StockOutManualSchema, params.data) as StockOutManualDto

        const { Item, QrBundle, QrBatch, StockMovement, StockMovementBundle, sequelize } = DB_PRIMARY

        // 2) Load bundles with batch info (no lock)
        const bundles = await QrBundle.findAll({
            where: { id: dto.bundleIds },
            attributes: ['id', 'QrBatchId', 'piecesCount', 'status'],
            include: [
                {
                    model: QrBatch,
                    as: 'QrBatch',
                    attributes: ['id', 'batchCode', 'ItemId'],
                },
            ],
        })

        const bundleMap = createBundleMap(bundles)

        const resultsMap = new Map<string, StockOutResultItem>()
        const groups = groupBundleIdsByItemId(bundles)

        // 3) Pre-validate existence and status
        preValidateBundles(dto.bundleIds, bundleMap, resultsMap)

        // 4) Process per ItemId with transaction
        for (const [itemId, bundleIds] of groups.entries()) {
            try {
                await sequelize.transaction(async (transaction: Transaction) => {
                    // 4a) Lock item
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

                    // 4b) Lock bundles and validate
                    const validBundles = await lockAndValidateBundles({
                        QrBundle,
                        transaction,
                        bundleIds,
                        resultsMap,
                    })

                    if (validBundles.length === 0) {
                        return
                    }

                    // 4c) Group valid bundles by batch
                    const batchGroups = groupBundlesByBatch(validBundles, bundleMap)
                    const batchEntries = Array.from(batchGroups.entries()).sort((a, b) => {
                        return a[1].batchCode.localeCompare(b[1].batchCode)
                    })

                    // 4d) Update item stock and log movements
                    await applyStockMovements({
                        itemId,
                        item,
                        CreatedByAccountId: params.CreatedByAccountId,
                        batchEntries,
                        StockMovement,
                        StockMovementBundle,
                        transaction,
                    })

                    await QrBundle.update(
                        { status: QR_BUNDLE.STATUS.STOCK_OUT },
                        { where: { id: validBundles.map((b) => b.id) }, transaction }
                    )

                    for (const bundle of validBundles) {
                        resultsMap.set(bundle.id, buildResult(bundle.id, 'SUCCESS'))
                    }
                })
            } catch {
                for (const bundleId of bundleIds) {
                    if (!resultsMap.has(bundleId)) {
                        resultsMap.set(bundleId, buildResult(bundleId, 'FAILED', 'SYSTEM_ERROR'))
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

export const stockOutManualUseCase = new StockOutManualUseCase()
