import { badRequest, entityNotFound, internalError } from '../../../helpers/ErrorHelper'
import { PRODUCT_MASTER, QR_BUNDLE, REPACKING, QrBundleStatusType } from '../../../constants/AppConstants'
import { CreateAdjustmentDto } from '../../../schemas/AdjustmentSchema'
import { validatePanelLength } from '../../order/helpers/OrderValidationHelper'
import { validateCuttingAllocation } from './CuttingAllocationHelper'

type SourceBundleWithRelations = any
type ProductMasterWithFields = any
type RepackingSourceBundleStatus = Extract<
    QrBundleStatusType,
    | typeof QR_BUNDLE.STATUS.QR_GENERATED
    | typeof QR_BUNDLE.STATUS.IN_STOCK
>

export interface PreparedAdjustmentSourceBundle {
    bundle: SourceBundleWithRelations
    ProductMaster: ProductMasterWithFields
    bundleId: string
    itemId: string
    productMasterId: string
    batchCode: string
    itemCode: string
    lengthMm: number
    itemName: string
    displaySpecification: string | null
    piecesCount: number
    previousStatus: RepackingSourceBundleStatus
}

export interface PreparedAdjustmentResult {
    lengthMm: number
    classification: typeof REPACKING.RESULT_CLASSIFICATION[keyof typeof REPACKING.RESULT_CLASSIFICATION]
    bundles: Array<{ qty: number; piecesCount: number }>
    totalBundles: number
    totalPieces: number
}

export interface PreparedAdjustmentGroup {
    groupNo: number
    ProductMaster: ProductMasterWithFields
    ProductMasterId: string
    SourceItemId: string
    sourceItemCode: string
    sourceLengthMm: number
    snapItemName: string
    snapDisplaySpecification: string | null
    sourceBundles: PreparedAdjustmentSourceBundle[]
    results: PreparedAdjustmentResult[]
    sourceTotalBundles: number
    sourceTotalPieces: number
    sourceTotalLengthMm: number
    resultTotalBundles: number
    resultTotalPieces: number
    resultUsedLengthMm: number
    offcutLengthMm: number
}

export interface PreparedCreateAdjustmentData {
    groups: PreparedAdjustmentGroup[]
    sourceBundles: PreparedAdjustmentSourceBundle[]
    sourceBundleIds: string[]
}

/**
 * Calculate total generated bundles and pieces for one result length.
 */
function calculateResultTotals(result: CreateAdjustmentDto['groups'][number]['results'][number]) {
    return {
        totalBundles: result.bundles.reduce((sum, bundle) => sum + bundle.qty, 0),
        totalPieces: result.bundles.reduce(
            (sum, bundle) => sum + (bundle.qty * bundle.piecesCount),
            0
        ),
    }
}

/**
 * Validate and prepare all data needed by `CreateAdjustmentUseCase`.
 *
 * This helper performs read-only checks before the transaction:
 * - source bundle existence and status;
 * - source product category and length availability;
 * - group consistency;
 * - request guard values;
 * - result length and cutting allocation.
 */
export async function prepareCreateAdjustmentData(
    dto: CreateAdjustmentDto
): Promise<PreparedCreateAdjustmentData> {
    const { QrBundle, QrBatch, Item, ProductMaster } = DB_PRIMARY
    const sourceBundleIds = dto.groups.flatMap((group) => group.sourceBundleIds)
    const uniqueSourceBundleIds = new Set(sourceBundleIds)

    if (uniqueSourceBundleIds.size !== sourceBundleIds.length) {
        throw badRequest('AdjustmentSourceBundleDuplicate')
    }

    // Step 1: reject duplicate scans, then load every source bundle with its batch and item.
    // Product masters are loaded in a second query to avoid repeating the same product row
    // for every source bundle in large adjustment requests.
    const sourceBundles = await QrBundle.findAll({
        where: { id: sourceBundleIds },
        attributes: ['id', 'bundleCode', 'QrBatchId', 'piecesCount', 'status'],
        include: [
            {
                model: QrBatch,
                as: 'QrBatch',
                attributes: ['id', 'batchCode', 'ItemId'],
                include: [
                    {
                        model: Item,
                        as: 'Item',
                        attributes: ['id', 'itemCode', 'lengthMm', 'ProductMasterId'],
                    },
                ],
            },
        ],
        order: [['id', 'ASC']],
    })

    if (sourceBundles.length !== sourceBundleIds.length) {
        throw entityNotFound('QR Bundle')
    }

    const productMasterIds = Array.from(new Set(
        (sourceBundles as any[]).map((bundle) => bundle.QrBatch?.Item?.ProductMasterId).filter(Boolean)
    ))

    const productMasters = productMasterIds.length > 0
        ? await ProductMaster.findAll({
            where: { id: productMasterIds },
            attributes: [
                'id',
                'category',
                'code',
                'name',
                'panelType',
                'thicknessMm',
                'diameterMm',
                'hollowCount',
                'widthMm',
                'wireType',
                'wiredCode',
                'displaySpecification',
                'minLengthMm',
                'maxLengthMm',
                'lengthStepMm',
                'status',
            ],
        })
        : []

    const productMasterMap = new Map<string, ProductMasterWithFields>()
    for (const productMaster of productMasters as any[]) {
        productMasterMap.set(productMaster.id, productMaster)
    }

    // Step 2: normalize source bundle relations into a map keyed by QR bundle ID.
    const sourceBundleMap = new Map<string, PreparedAdjustmentSourceBundle>()
    for (const bundle of sourceBundles as any[]) {
        const batch = bundle.QrBatch
        const item = batch?.Item
        const productMaster = item?.ProductMasterId
            ? productMasterMap.get(item.ProductMasterId)
            : null

        if (!batch || !item || !productMaster) {
            throw internalError('InternalServerError')
        }

        if (
            bundle.status !== QR_BUNDLE.STATUS.QR_GENERATED &&
            bundle.status !== QR_BUNDLE.STATUS.IN_STOCK
        ) {
            throw badRequest('RepackingSourceBundleStatusInvalid')
        }

        if (productMaster.category !== PRODUCT_MASTER.CATEGORY.PANEL) {
            throw badRequest('ProductItemInvalid')
        }

        if (productMaster.status !== PRODUCT_MASTER.STATUS.PUBLISHED) {
            throw badRequest('ProductNotPublished')
        }

        if (item.lengthMm == null) {
            throw badRequest('PanelLengthRequired')
        }

        sourceBundleMap.set(bundle.id, {
            bundle,
            ProductMaster: productMaster,
            bundleId: bundle.id,
            itemId: item.id,
            productMasterId: item.ProductMasterId,
            batchCode: batch.batchCode,
            itemCode: item.itemCode,
            lengthMm: Number(item.lengthMm),
            itemName: productMaster.name,
            displaySpecification: productMaster.displaySpecification ?? null,
            piecesCount: Number(bundle.piecesCount),
            previousStatus: bundle.status,
        })
    }

    // Step 3: validate each request group and derive its persisted summary values.
    const preparedGroups: PreparedAdjustmentGroup[] = dto.groups.map((group, index) => {
        const groupSourceBundles = group.sourceBundleIds.map((sourceBundleId) => {
            const sourceBundle = sourceBundleMap.get(sourceBundleId)
            if (!sourceBundle) {
                throw entityNotFound('QR Bundle')
            }
            return sourceBundle
        })
        const firstSourceBundle = groupSourceBundles[0]
        const firstProductMaster = firstSourceBundle.ProductMaster

        // Every source bundle in one group must represent the same item and source length.
        for (const sourceBundle of groupSourceBundles) {
            if (sourceBundle.productMasterId !== firstSourceBundle.productMasterId) {
                throw badRequest('AdjustmentSourceGroupProductMismatch')
            }
            if (sourceBundle.itemId !== firstSourceBundle.itemId) {
                throw badRequest('AdjustmentSourceGroupItemMismatch')
            }
            if (sourceBundle.lengthMm !== firstSourceBundle.lengthMm) {
                throw badRequest('AdjustmentSourceLengthMismatch')
            }
        }

        // Guard against stale UI state by comparing request values to scanned bundle data.
        if (group.ProductMasterId !== firstSourceBundle.productMasterId) {
            throw badRequest('AdjustmentSourceGroupProductMismatch')
        }
        if (group.sourceLengthMm !== firstSourceBundle.lengthMm) {
            throw badRequest('AdjustmentSourceLengthMismatch')
        }

        // Result rows decide whether this group is repacking or recutting per output length.
        const results: PreparedAdjustmentResult[] = group.results.map((result) => {
            validatePanelLength(
                result.lengthMm,
                firstProductMaster.minLengthMm,
                firstProductMaster.maxLengthMm,
                firstProductMaster.lengthStepMm
            )

            const totals = calculateResultTotals(result)

            return {
                lengthMm: result.lengthMm,
                classification: result.lengthMm === firstSourceBundle.lengthMm
                    ? REPACKING.RESULT_CLASSIFICATION.REPACKING
                    : REPACKING.RESULT_CLASSIFICATION.RECUTTING,
                bundles: result.bundles,
                totalBundles: totals.totalBundles,
                totalPieces: totals.totalPieces,
            }
        })

        // Summaries are stored on the group row so list/detail reads stay lightweight.
        const sourceTotalBundles = groupSourceBundles.length
        const sourceTotalPieces = groupSourceBundles.reduce(
            (sum, sourceBundle) => sum + sourceBundle.piecesCount,
            0
        )
        const resultTotalBundles = results.reduce((sum, result) => sum + result.totalBundles, 0)
        const resultTotalPieces = results.reduce((sum, result) => sum + result.totalPieces, 0)

        // Cutting allocation validates that output pieces can be produced from actual source pieces.
        const cuttingSummary = validateCuttingAllocation({
            sourceLengthMm: firstSourceBundle.lengthMm,
            sourcePieces: sourceTotalPieces,
            results: results.map((result) => ({
                lengthMm: result.lengthMm,
                totalPieces: result.totalPieces,
            })),
        })

        // Prepared data is intentionally shaped close to the DB snapshots written later.
        return {
            groupNo: index + 1,
            ProductMaster: firstProductMaster,
            ProductMasterId: firstSourceBundle.productMasterId,
            SourceItemId: firstSourceBundle.itemId,
            sourceItemCode: firstSourceBundle.itemCode,
            sourceLengthMm: firstSourceBundle.lengthMm,
            snapItemName: firstSourceBundle.itemName,
            snapDisplaySpecification: firstSourceBundle.displaySpecification,
            sourceBundles: groupSourceBundles,
            results,
            sourceTotalBundles,
            sourceTotalPieces,
            sourceTotalLengthMm: cuttingSummary.sourceTotalLengthMm,
            resultTotalBundles,
            resultTotalPieces,
            resultUsedLengthMm: cuttingSummary.resultUsedLengthMm,
            offcutLengthMm: cuttingSummary.offcutLengthMm,
        }
    })

    return {
        groups: preparedGroups,
        sourceBundles: preparedGroups.flatMap((group) => group.sourceBundles),
        sourceBundleIds,
    }
}
