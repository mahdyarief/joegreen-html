import { v7 as uuidv7 } from 'uuid'
import { Op, Transaction } from 'sequelize'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { CreateAdjustmentDto, CreateAdjustmentSchema } from '../../schemas/AdjustmentSchema'
import { QR_BUNDLE, REPACKING, STOCK_MOVEMENT } from '../../constants/AppConstants'
import { formatSequenceCode, nextSequenceValue } from '../../helpers/SequenceHelper'
import { nowSg } from '../../helpers/TimeHelper'
import { allocateStockMovementCodes } from '../stockMovement/helpers/StockMovementCodeHelper'
import { badRequest, entityNotFound, internalError } from '../../helpers/ErrorHelper'
import QueueManager from '../../queues/QueueManager'
import { QUEUE_NAMES } from '../../config/BullMQConfig'
import { fireAndForget } from '../../helpers/SafeExecute'
import { generateItemCode } from '../../helpers/ItemHelper'
import { createQrBatchFromItemForAdjustment } from './helpers/CreateQrBatchFromItemForAdjustmentHelper'
import {
    PreparedAdjustmentGroup,
    PreparedAdjustmentSourceBundle,
    prepareCreateAdjustmentData,
} from './helpers/AdjustmentValidationHelper'

interface CreateAdjustmentParams {
    data: unknown
    CreatedByAccountId: string
}

interface CreateAdjustmentResult {
    id: string
    code: string
}

interface AdjustmentResultItem {
    id: string
    itemCode: string
}

interface RequestedResultItem {
    cacheKey: string
    itemCode: string
    ProductMaster: any
    lengthMm: number
}

/**
 * Build monthly sequential repacking code.
 *
 * Format: `RPK-YYMM-NNNN`.
 */
function buildRepackingCode(now: Date, sequence: number): string {
    const yy = String(now.getFullYear()).slice(-2)
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    return formatSequenceCode(
        `${REPACKING.CODE_PREFIX}-${yy}${mm}`,
        sequence,
        REPACKING.CODE_PAD_LENGTH
    )
}

/**
 * Group source bundles that must deduct stock.
 *
 * Only source bundles that were previously `IN_STOCK` affect cached item stock.
 * Bundles that were only `QR_GENERATED` are invalidated without stock movement.
 */
function groupDeductedSourceBundlesByItemId(sourceBundles: PreparedAdjustmentSourceBundle[]) {
    const groups = new Map<string, { pieces: number; bundles: PreparedAdjustmentSourceBundle[] }>()

    for (const sourceBundle of sourceBundles) {
        if (sourceBundle.previousStatus !== QR_BUNDLE.STATUS.IN_STOCK) {
            continue
        }

        if (!groups.has(sourceBundle.itemId)) {
            groups.set(sourceBundle.itemId, { pieces: 0, bundles: [] })
        }

        const group = groups.get(sourceBundle.itemId)!
        group.pieces += sourceBundle.piecesCount
        group.bundles.push(sourceBundle)
    }

    return groups
}

/**
 * Collect unique output item requests from all result rows.
 *
 * The cache key uses product master and length because that is the business identity of
 * an item, while itemCode is the DB lookup key generated from the same values.
 */
function collectRequestedResultItems(
    groups: PreparedAdjustmentGroup[]
): Map<string, RequestedResultItem> {
    const requestedItems = new Map<string, RequestedResultItem>()

    for (const group of groups) {
        for (const result of group.results) {
            const cacheKey = `${group.ProductMasterId}:${result.lengthMm}`

            if (!requestedItems.has(cacheKey)) {
                requestedItems.set(cacheKey, {
                    cacheKey,
                    itemCode: generateItemCode(group.ProductMaster, result.lengthMm),
                    ProductMaster: group.ProductMaster,
                    lengthMm: result.lengthMm,
                })
            }
        }
    }

    return requestedItems
}

/**
 * Preload existing output items in one query before creating missing items in the transaction.
 */
async function preloadExistingResultItems(
    requestedItems: Map<string, RequestedResultItem>
): Promise<Map<string, AdjustmentResultItem>> {
    const itemCache = new Map<string, AdjustmentResultItem>()
    const itemCodes = Array.from(requestedItems.values()).map((item) => item.itemCode)

    if (itemCodes.length === 0) {
        return itemCache
    }

    const { Item } = DB_PRIMARY
    const existingItems = await Item.findAll({
        where: {
            itemCode: { [Op.in]: itemCodes },
        },
        attributes: ['id', 'itemCode'],
    })

    const itemByCode = new Map<string, AdjustmentResultItem>()
    for (const item of existingItems as any[]) {
        itemByCode.set(item.itemCode, {
            id: item.id,
            itemCode: item.itemCode,
        })
    }

    for (const requestedItem of requestedItems.values()) {
        const existingItem = itemByCode.get(requestedItem.itemCode)
        if (existingItem) {
            itemCache.set(requestedItem.cacheKey, existingItem)
        }
    }

    return itemCache
}

/**
 * Find or create an output item from the already-preloaded product master.
 *
 * This keeps create adjustment lighter than calling the generic CreateItemUseCase for every
 * unique result length because source validation already loaded the ProductMaster needed to
 * generate the item code.
 */
async function findOrCreateResultItem(params: {
    ProductMaster: any
    lengthMm: number
    transaction: Transaction
}): Promise<AdjustmentResultItem> {
    const { ProductMaster, lengthMm, transaction } = params
    const { Item } = DB_PRIMARY
    const itemCode = generateItemCode(ProductMaster, lengthMm)

    const [item, created] = await Item.findOrCreate({
        where: { itemCode },
        defaults: {
            id: uuidv7(),
            ProductMasterId: ProductMaster.id,
            itemCode,
            lengthMm,
            stockPcs: 0,
        },
        transaction,
    })

    // A concurrent creator may have committed after preload. Own that Item lock before
    // taking shared sequences, otherwise its QR writer can wait on our sequence while
    // our output batch insert waits on its Item FK lock. Newly inserted rows are already owned.
    if (!created) {
        const lockedItem = await Item.findByPk(item.id, {
            attributes: ['id'],
            transaction,
            lock: transaction.LOCK.UPDATE,
        })
        if (!lockedItem) throw entityNotFound('Item')
    }

    return {
        id: item.id,
        itemCode: item.itemCode,
    }
}

export class CreateAdjustmentUseCase {
    /**
     * Create one Adjustment V2 transaction.
     *
     * The use case validates source bundles and cutting allocation before opening the DB
     * transaction, then locks source bundles inside the transaction to prevent concurrent
     * consumption of the same QR bundle.
     */
    async execute(params: CreateAdjustmentParams): Promise<CreateAdjustmentResult> {
        // Step 1: validate payload and prepare all source/result business data.
        const dto = validateAllOrThrow(CreateAdjustmentSchema, params.data) as CreateAdjustmentDto
        const prepared = await prepareCreateAdjustmentData(dto)
        const requestedResultItems = collectRequestedResultItems(prepared.groups)
        const preloadedItemCache = await preloadExistingResultItems(requestedResultItems)

        const {
            sequelize,
            Repacking,
            RepackingGroup,
            RepackingSourceBundle,
            RepackingResultBatch,
            QrBundle,
            Item,
            StockMovement,
            StockMovementBundle,
        } = DB_PRIMARY

        return sequelize.transaction(async (transaction: Transaction) => {
            // Lock all source and existing output Items before bundles or shared sequences.
            // QR_GENERATED sources can become IN_STOCK while waiting for this lock.
            const sourceItemIds = [...new Set(prepared.sourceBundles.map((bundle) => bundle.itemId))]
            const itemIds = [...new Set([
                ...sourceItemIds,
                ...Array.from(preloadedItemCache.values()).map((item) => item.id),
            ])].sort()
            const lockedItems = await Item.findAll({
                where: { id: itemIds },
                order: [['id', 'ASC']],
                transaction,
                lock: transaction.LOCK.UPDATE,
            })
            const itemMap = new Map<string, any>(lockedItems.map((item: any) => [item.id, item]))
            if (itemIds.some((id) => !itemMap.has(id))) {
                throw internalError('InternalServerError')
            }
            // Resolve output Item uniqueness before holding repacking/QR sequences.
            const itemCache = new Map<string, AdjustmentResultItem>(preloadedItemCache)
            for (const requestedItem of [...requestedResultItems.values()].sort((a, b) => a.itemCode.localeCompare(b.itemCode))) {
                if (!itemCache.has(requestedItem.cacheKey)) {
                    itemCache.set(requestedItem.cacheKey, await findOrCreateResultItem({
                        ProductMaster: requestedItem.ProductMaster,
                        lengthMm: requestedItem.lengthMm,
                        transaction,
                    }))
                }
            }

            // Step 2: generate adjustment code and create the header row.
            const now = nowSg()
            const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
            const repackingSequence = await nextSequenceValue(
                REPACKING.SEQUENCE_NAME,
                period,
                transaction
            )
            const repackingCode = buildRepackingCode(now, repackingSequence)

            const repacking = await Repacking.create(
                {
                    id: uuidv7(),
                    code: repackingCode,
                    CreatedByAccountId: params.CreatedByAccountId,
                },
                { transaction }
            )

            // Step 3: lock source bundles and revalidate statuses inside the transaction.
            const lockedSourceBundles = await QrBundle.findAll({
                where: { id: prepared.sourceBundleIds },
                attributes: ['id', 'status'],
                order: [['id', 'ASC']],
                transaction,
                lock: transaction.LOCK.UPDATE,
            })

            if (lockedSourceBundles.length !== prepared.sourceBundleIds.length) {
                throw entityNotFound('QR Bundle')
            }

            const lockedStatusMap = new Map<string, string>()
            for (const lockedBundle of lockedSourceBundles as any[]) {
                if (
                    lockedBundle.status !== QR_BUNDLE.STATUS.QR_GENERATED &&
                    lockedBundle.status !== QR_BUNDLE.STATUS.IN_STOCK
                ) {
                    throw badRequest('RepackingSourceBundleStatusInvalid')
                }
                lockedStatusMap.set(lockedBundle.id, lockedBundle.status)
            }

            // Step 4: sync the locked status into prepared snapshots before persisting source rows.
            for (const sourceBundle of prepared.sourceBundles) {
                const lockedStatus = lockedStatusMap.get(sourceBundle.bundleId)
                if (
                    lockedStatus !== QR_BUNDLE.STATUS.QR_GENERATED &&
                    lockedStatus !== QR_BUNDLE.STATUS.IN_STOCK
                ) {
                    throw badRequest('RepackingSourceBundleStatusInvalid')
                }

                sourceBundle.previousStatus = lockedStatus as PreparedAdjustmentSourceBundle['previousStatus']
            }

            const createdBatchIds: string[] = []
            const resultRows: any[] = []

            // Step 5: create group snapshots, source snapshots, output items, and output QR batches.
            for (const preparedGroup of prepared.groups) {
                const repackingGroup = await RepackingGroup.create(
                    {
                        RepackingId: repacking.id,
                        groupNo: preparedGroup.groupNo,
                        ProductMasterId: preparedGroup.ProductMasterId,
                        SourceItemId: preparedGroup.SourceItemId,
                        sourceItemCode: preparedGroup.sourceItemCode,
                        sourceLengthMm: preparedGroup.sourceLengthMm,
                        snapItemName: preparedGroup.snapItemName,
                        snapDisplaySpecification: preparedGroup.snapDisplaySpecification,
                        sourceTotalBundles: preparedGroup.sourceTotalBundles,
                        sourceTotalPieces: preparedGroup.sourceTotalPieces,
                        sourceTotalLengthMm: preparedGroup.sourceTotalLengthMm,
                        resultTotalBundles: preparedGroup.resultTotalBundles,
                        resultTotalPieces: preparedGroup.resultTotalPieces,
                        resultUsedLengthMm: preparedGroup.resultUsedLengthMm,
                        offcutLengthMm: preparedGroup.offcutLengthMm,
                    },
                    { transaction }
                )

                await RepackingSourceBundle.bulkCreate(
                    preparedGroup.sourceBundles.map((sourceBundle) => ({
                        RepackingId: repacking.id,
                        RepackingGroupId: repackingGroup.id,
                        QrBundleId: sourceBundle.bundleId,
                        previousStatus: sourceBundle.previousStatus,
                        isStockDeducted: sourceBundle.previousStatus === QR_BUNDLE.STATUS.IN_STOCK,
                        snapBundleCode: sourceBundle.bundle.bundleCode,
                        snapPiecesCount: sourceBundle.piecesCount,
                        snapBatchCode: sourceBundle.batchCode,
                    })),
                    { transaction }
                )

                for (const preparedResult of preparedGroup.results) {
                    // Reuse item lookup/creation within this transaction for repeated result lengths.
                    // ProductMaster was already loaded during validation, so this avoids another ProductMaster query.
                    const itemCacheKey = `${preparedGroup.ProductMasterId}:${preparedResult.lengthMm}`
                    const item = itemCache.get(itemCacheKey)
                    if (!item) throw internalError('InternalServerError')

                    const createdBatch = await createQrBatchFromItemForAdjustment({
                        Item: item,
                        bundles: preparedResult.bundles,
                        CreatedByAccountId: params.CreatedByAccountId,
                        transaction,
                    })

                    createdBatchIds.push(createdBatch.id)
                    resultRows.push({
                        RepackingId: repacking.id,
                        RepackingGroupId: repackingGroup.id,
                        ItemId: createdBatch.ItemId,
                        classification: preparedResult.classification,
                        QrBatchId: createdBatch.id,
                        snapItemCode: item.itemCode,
                        snapLengthMm: preparedResult.lengthMm,
                        snapBatchCode: createdBatch.batchCode,
                        snapTotalBundles: createdBatch.totalBundles,
                        snapTotalPieces: createdBatch.totalPieces,
                    })
                }
            }

            // Step 6: invalidate every consumed source bundle after all output rows are prepared.
            await QrBundle.update(
                { status: QR_BUNDLE.STATUS.INVALID },
                {
                    where: { id: prepared.sourceBundleIds },
                    transaction,
                }
            )

            // Step 7: create stock movements only for source bundles that were already in stock.
            const deductedGroups = groupDeductedSourceBundlesByItemId(prepared.sourceBundles)
            const deductedItemIds = Array.from(deductedGroups.keys()).sort((a, b) => a.localeCompare(b))

            if (deductedItemIds.length > 0) {
                const movementCreatedAt = nowSg()
                const movementCodes = await allocateStockMovementCodes(deductedItemIds.length, transaction, movementCreatedAt)
                let movementIndex = 0

                for (const itemId of deductedItemIds) {
                    const item = itemMap.get(itemId)
                    const group = deductedGroups.get(itemId)

                    if (!item || !group) {
                        throw internalError('InternalServerError')
                    }

                    const qtyBefore = Number(item.stockPcs)
                    const qtyAfter = qtyBefore - group.pieces

                    const movement = await StockMovement.create(
                        {
                            ItemId: itemId,
                            movementCode: movementCodes[movementIndex++],
                            createdAt: movementCreatedAt,
                            // Reuse the adjustment actor for its resulting ledger entry.
                            CreatedByAccountId: params.CreatedByAccountId,
                            movementType: STOCK_MOVEMENT.TYPE.OUT,
                            qty: group.pieces,
                            qtyBefore,
                            qtyAfter,
                            refType: STOCK_MOVEMENT.REF_TYPE.REPACKING,
                            refId: repacking.id,
                            refCode: repacking.code,
                        },
                        { transaction }
                    )

                    await StockMovementBundle.bulkCreate(
                        group.bundles.map((bundle) => ({
                            StockMovementId: movement.id,
                            BundleId: bundle.bundleId,
                            piecesCount: bundle.piecesCount,
                        })),
                        { transaction }
                    )

                    await item.update({ stockPcs: qtyAfter }, { transaction })
                }
            }

            // Step 8: persist result batch snapshots after output QR batches are created.
            if (resultRows.length > 0) {
                await RepackingResultBatch.bulkCreate(resultRows, { transaction })
            }

            // Step 9: queue generated QR batch export jobs after the transaction commits.
            if (createdBatchIds.length > 0) {
                transaction.afterCommit(() => {
                    fireAndForget('Adjustment:QrBatchExport', () =>
                        QueueManager.addBulkJobs(
                            QUEUE_NAMES.QR_BATCH_EXPORT_PDF,
                            createdBatchIds.map((qrBatchId) => ({
                                name: QUEUE_NAMES.QR_BATCH_EXPORT_PDF,
                                data: { QrBatchId: qrBatchId },
                            }))
                        )
                    )
                })
            }

            // Step 10: return the created adjustment identity for FE navigation.
            return {
                id: repacking.id,
                code: repacking.code,
            }
        })
    }
}

export const createAdjustmentUseCase = new CreateAdjustmentUseCase()
