/**
 * StockOutUseCase - Stock out bundles (QR-based) with per-item transactions
 *
 * NOTE (Deprecated flow as of 2026-02-05 client request):
 * - This use case links stock-out to orders (OrderId / OrderItem).
 * - New requirement: stock-out should be manual (no order linkage).
 * - Keep this for backward compatibility only; use the manual stock-out use case going forward.
 */
import { Transaction } from 'sequelize'
import { allocateStockMovementCodes } from './helpers/StockMovementCodeHelper'
import { nowSg } from '../../helpers/TimeHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { StockOutSchema, StockOutDto } from '../../schemas/StockMovementSchema'
import { ORDER, QR_BUNDLE, STOCK_MOVEMENT } from '../../constants/AppConstants'
import { markOrderFulfilledIfComplete } from '../order/helpers/OrderFulfillmentHelper'
import {
    buildStockMovementSummaryResult,
    createBundleMap,
    groupBundleIdsByItemId,
} from './helpers/StockMovementHelpers'
import {
    buildResult,
    lockAndValidateBundles,
    preValidateBundles,
    StockOutResult,
    StockOutResultItem,
} from './helpers/StockOutHelper'

/** Input boundary for the deprecated order-linked Stock Out flow. */
interface StockOutParams {
    data: unknown
    CreatedByAccountId: string
}

/**
 * Build a uniform result when order is not allowed for stock out.
 *
 * @param bundleIds - Bundle IDs to mark as failed.
 * @returns Summary result with ORDER_NOT_ALLOWED reason.
 */
function buildOrderNotAllowedResults(bundleIds: string[]): StockOutResult {
    const results = bundleIds.map((id) => buildResult(id, 'FAILED', 'ORDER_NOT_ALLOWED'))
    return {
        total: results.length,
        successCount: 0,
        failedCount: results.length,
        results,
    }
}

export class StockOutUseCase {
    /**
     * Stock out bundles by QR scanning results.
     * - Transaction boundary: per ItemId
     * - Locks: order_item, item, and bundle rows only
     *
     * @param params - Request data and authenticated creator account ID.
     * @returns Summary result with per-bundle outcomes.
     */
    async execute(params: StockOutParams): Promise<StockOutResult> {
        // 1) Validate input
        const dto = validateAllOrThrow(StockOutSchema, params.data) as StockOutDto

        const { Order, OrderItem, Item, QrBundle, QrBatch, StockMovement, StockMovementBundle, sequelize } = DB_PRIMARY

        // 2) Load order (no lock) and validate status
        // Note: Client adjustment without ON_DELIVERY/DELIVERED flow (2026/02/04)
        // Purpose: Stock out allowed at order_confirmed
        const order = await Order.findByPk(dto.orderId)
        if (!order || order.status !== ORDER.STATUS.ORDER_CONFIRMED) {
            return buildOrderNotAllowedResults(dto.bundleIds)
        }

        // 3) Load bundles with batch info (no lock)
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

        // 4) Pre-validate existence and status
        preValidateBundles(dto.bundleIds, bundleMap, resultsMap)

        // 5) Process per ItemId with transaction
        for (const [itemId, bundleIds] of groups.entries()) {
            try {
                await sequelize.transaction(async (transaction: Transaction) => {
                    // 5a) Lock order item
                    const orderItem = await OrderItem.findOne({
                        where: { OrderId: dto.orderId, ItemId: itemId },
                        transaction,
                        lock: transaction.LOCK.UPDATE,
                    })

                    if (!orderItem) {
                        for (const bundleId of bundleIds) {
                            if (!resultsMap.has(bundleId)) {
                                resultsMap.set(bundleId, buildResult(bundleId, 'FAILED', 'ITEM_NOT_IN_ORDER'))
                            }
                        }
                        return
                    }

                    // 5b) Lock item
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

                    // 5c) Lock bundles and validate
                    const validBundles = await lockAndValidateBundles({
                        QrBundle,
                        transaction,
                        bundleIds,
                        resultsMap,
                    })

                    if (validBundles.length === 0) {
                        return
                    }

                    const totalPieces = validBundles.reduce((sum, b) => sum + b.piecesCount, 0)
                    const qtyOutBefore = Number(orderItem.qtyOut)
                    const stockBefore = Number(item.stockPcs)

                    // 5d) Validate qty limit
                    if (qtyOutBefore + totalPieces > Number(orderItem.quantity)) {
                        for (const bundle of validBundles) {
                            resultsMap.set(bundle.id, buildResult(bundle.id, 'FAILED', 'QTY_EXCEEDED'))
                        }
                        return
                    }

                    // 5e) Update order item and item stock
                    const qtyOutAfter = qtyOutBefore + totalPieces
                    const isFulfilled = qtyOutAfter === Number(orderItem.quantity)

                    await orderItem.update(
                        {
                            qtyOut: qtyOutAfter,
                            fulfillmentStatus: isFulfilled ? ORDER.ORDER_ITEM_STATUS.FULFILLED : ORDER.ORDER_ITEM_STATUS.PENDING,
                        },
                        { transaction }
                    )

                    const stockAfter = stockBefore - totalPieces
                    await item.update({ stockPcs: stockAfter }, { transaction })

                    await QrBundle.update(
                        { status: QR_BUNDLE.STATUS.STOCK_OUT },
                        { where: { id: validBundles.map((b) => b.id) }, transaction }
                    )

                    // 5f) Insert stock movement summary + detail
                    const movementCreatedAt = nowSg()
                    const [movementCode] = await allocateStockMovementCodes(1, transaction, movementCreatedAt)
                    const movement = await StockMovement.create(
                        {
                            movementCode,
                            createdAt: movementCreatedAt,
                            ItemId: itemId,
                            CreatedByAccountId: params.CreatedByAccountId,
                            movementType: STOCK_MOVEMENT.TYPE.OUT,
                            qty: totalPieces,
                            qtyBefore: stockBefore,
                            qtyAfter: stockAfter,
                            refType: STOCK_MOVEMENT.REF_TYPE.ORDER_ITEM,
                            refId: orderItem.id,
                            refCode: order.orderCode,
                        },
                        { transaction }
                    )

                    const movementBundles = validBundles.map((bundle) => ({
                        StockMovementId: movement.id,
                        BundleId: bundle.id,
                        piecesCount: bundle.piecesCount,
                    }))
                    await StockMovementBundle.bulkCreate(movementBundles, { transaction })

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

        // 6) Mark order fulfilled if all PANEL items are fulfilled
        // Note: Client adjustment without ON_DELIVERY/DELIVERED flow (2026/02/04)
        // Purpose: Order completion tracked by isFulfilled instead of delivered status
        await markOrderFulfilledIfComplete({ orderId: dto.orderId })

        return buildStockMovementSummaryResult({
            bundleIds: dto.bundleIds,
            resultsMap,
            fallback: (id) => buildResult(id, 'FAILED', 'SYSTEM_ERROR'),
        })
    }
}

export const stockOutUseCase = new StockOutUseCase()
