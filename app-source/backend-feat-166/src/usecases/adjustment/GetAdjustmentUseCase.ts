import { validate } from '../../helpers/ZodHelper'
import { entityNotFound } from '../../helpers/ErrorHelper'
import {
    AdjustmentIdParamDto,
    AdjustmentIdParamSchema,
} from '../../schemas/AdjustmentSchema'
import { buildUploadUrl } from '../../helpers/UploadHelper'

interface AdjustmentDetailBundleFile {
    id: string
    objectKey: string
    originalName: string
    isPublic: boolean
    url: string
}

interface AdjustmentDetailBundle {
    id: string
    bundleCode: string
}

interface AdjustmentDetailSourceBundle {
    rowId: number
    QrBundleId: string
    bundleCode: string
    batchCode: string
    totalLengthMm: number
    previousStatus: string
    isStockDeducted: boolean
    piecesCount: number
}

interface AdjustmentDetailResultConfig {
    resultBatchId: number
    classification: string
    ItemId: string
    itemCode: string
    lengthMm: number
    QrBatchId: string
    batchCode: string
    qty: number
    piecesCount: number
    totalPieces: number
    totalLengthMm: number
    bundles: AdjustmentDetailBundle[]
}

interface AdjustmentDetailGroupSummary {
    sourceBundleCount: number
    resultBundleCount: number
    sourceTotalPieces: number
    resultTotalPieces: number
    sourceTotalLengthMm: number
    resultUsedLengthMm: number
    offcutLengthMm: number
}

interface AdjustmentDetailGroup {
    id: number
    groupNo: number
    ProductMasterId: string
    sourceItem: {
        id: string
        itemCode: string
        lengthMm: number
        name: string
        displaySpecification: string | null
    }
    summary: AdjustmentDetailGroupSummary
    sourceBundles: AdjustmentDetailSourceBundle[]
    resultConfigs: AdjustmentDetailResultConfig[]
}

interface AdjustmentGeneratedBundle extends AdjustmentDetailBundle {
    QrBatchId: string
    batchCode: string
    piecesCount: number
    status: string
    createdAt: Date
    File: AdjustmentDetailBundleFile | null
}

interface GetAdjustmentResult {
    id: string
    code: string
    CreatedByAccountId: string
    CreatedByAccount: {
        id: string
        fullName: string
    } | null
    createdAt: Date
    summary: {
        sourceBundleCount: number
        resultBundleCount: number
    }
    groups: AdjustmentDetailGroup[]
    generatedBundles: AdjustmentGeneratedBundle[]
}

/**
 * Convert an upload model into the file shape expected by the detail page.
 */
function mapBundleFile(file: any): AdjustmentDetailBundleFile | null {
    if (!file) return null

    return {
        id: file.id,
        objectKey: file.objectKey,
        originalName: file.originalName,
        isPublic: file.isPublic ?? false,
        url: buildUploadUrl({
            id: file.id,
            objectKey: file.objectKey,
            isPublic: file.isPublic ?? false,
        }),
    }
}

/**
 * Compress generated bundles into UI cards grouped by pieces count.
 *
 * Each result config mirrors one card in the "New Bundle Configuration" column.
 * The database stores one result batch per output item/length, but the UI displays one
 * card per bundle configuration, for example `2x4=8 pcs` and `1x2=2 pcs`.
 */
function buildResultConfigs(
    resultRow: any,
    bundles: Array<AdjustmentDetailBundle & { piecesCount: number }>
): AdjustmentDetailResultConfig[] {
    const configMap = new Map<number, Array<AdjustmentDetailBundle & { piecesCount: number }>>()

    for (const bundle of bundles) {
        // Group concrete generated bundles by their pieces count.
        // This is enough because one config means every bundle in that config has the same pcs.
        if (!configMap.has(bundle.piecesCount)) {
            configMap.set(bundle.piecesCount, [])
        }

        configMap.get(bundle.piecesCount)!.push(bundle)
    }

    const lengthMm = Number(resultRow.snapLengthMm)
    return Array.from(configMap.entries()).map(([piecesCount, configBundles]) => {
        const totalPieces = configBundles.reduce((sum, bundle) => sum + bundle.piecesCount, 0)

        // Flatten batch metadata and config metadata into one object so FE can render
        // the right-side config card without doing another grouping pass.
        return {
            resultBatchId: Number(resultRow.id),
            classification: resultRow.classification,
            ItemId: resultRow.ItemId,
            itemCode: resultRow.snapItemCode,
            lengthMm,
            QrBatchId: resultRow.QrBatchId,
            batchCode: resultRow.snapBatchCode,
            qty: configBundles.length,
            piecesCount,
            totalPieces,
            totalLengthMm: lengthMm * totalPieces,
            bundles: configBundles.map((bundle) => ({
                id: bundle.id,
                bundleCode: bundle.bundleCode,
            })),
        }
    })
}

/**
 * Aggregate bundle counts into the top-level detail summary.
 */
function sumSummary(groups: AdjustmentDetailGroup[]) {
    return groups.reduce(
        (acc, group) => {
            acc.sourceBundleCount += group.summary.sourceBundleCount
            acc.resultBundleCount += group.summary.resultBundleCount
            return acc
        },
        {
            sourceBundleCount: 0,
            resultBundleCount: 0,
        }
    )
}

export class GetAdjustmentUseCase {
    /**
     * Build the Adjustment V2 detail response for the new detail page.
     *
     * The response is assembled as a UI view-model:
     * - source bundle cards use persisted snapshots, so no live source QR bundle query is needed;
     * - right-side result cards are flattened into `resultConfigs`;
     * - only generated bundles load live QR/file data because the QR section needs status and file URL.
     *
     * Product, item, stock movement, and QR batch joins are intentionally avoided because
     * group/result snapshots already contain the display fields needed by the detail page.
     */
    async execute(params: unknown): Promise<GetAdjustmentResult> {
        // Step 1: validate route params and load the adjustment header.
        const { id } = validate(AdjustmentIdParamSchema, params) as AdjustmentIdParamDto

        const {
            Repacking,
            Account,
            RepackingGroup,
            RepackingSourceBundle,
            RepackingResultBatch,
            QrBundle,
            Upload,
        } = DB_PRIMARY

        const repacking = await Repacking.findByPk(id, {
            attributes: ['id', 'code', 'CreatedByAccountId', 'createdAt'],
            include: [
                {
                    model: Account,
                    as: 'CreatedByAccount',
                    attributes: ['id', 'fullName'],
                    required: false,
                },
            ],
        })

        if (!repacking) {
            throw entityNotFound('Adjustment')
        }

        // Step 2: load group snapshots. V2 detail requires group-aware adjustment records.
        const groupRows = await RepackingGroup.findAll({
            where: { RepackingId: id },
            attributes: [
                'id',
                'RepackingId',
                'groupNo',
                'ProductMasterId',
                'SourceItemId',
                'sourceItemCode',
                'sourceLengthMm',
                'snapItemName',
                'snapDisplaySpecification',
                'sourceTotalBundles',
                'sourceTotalPieces',
                'sourceTotalLengthMm',
                'resultTotalBundles',
                'resultTotalPieces',
                'resultUsedLengthMm',
                'offcutLengthMm',
            ],
            order: [['groupNo', 'ASC']],
        })

        if (groupRows.length === 0) {
            throw entityNotFound('Adjustment')
        }

        // Step 3: load source and result snapshot rows for this adjustment.
        // Source snapshots are enough for the left-side cards: bundle code, batch code, pcs, and previous status.
        const [sourceRows, resultRows] = await Promise.all([
            RepackingSourceBundle.findAll({
                where: { RepackingId: id },
                attributes: [
                    'id',
                    'RepackingGroupId',
                    'QrBundleId',
                    'previousStatus',
                    'isStockDeducted',
                    'snapBundleCode',
                    'snapPiecesCount',
                    'snapBatchCode',
                ],
                order: [['id', 'ASC']],
            }),
            RepackingResultBatch.findAll({
                where: { RepackingId: id },
                attributes: [
                    'id',
                    'RepackingGroupId',
                    'classification',
                    'ItemId',
                    'QrBatchId',
                    'snapItemCode',
                    'snapLengthMm',
                    'snapBatchCode',
                    'snapTotalBundles',
                    'snapTotalPieces',
                ],
                order: [['id', 'ASC']],
            }),
        ])

        const resultQrBatchIds = Array.from(new Set(
            (resultRows as any[]).map((resultRow) => resultRow.QrBatchId)
        ))

        // Step 4: load generated QR bundles and optional QR files for the bottom QR section.
        // This is the only live QR bundle query in the detail endpoint.
        const generatedQrBundles = resultQrBatchIds.length > 0
            ? await QrBundle.findAll({
                where: { QrBatchId: resultQrBatchIds },
                attributes: ['id', 'bundleCode', 'QrBatchId', 'piecesCount', 'status', 'createdAt'],
                include: [
                    {
                        model: Upload,
                        as: 'File',
                        attributes: ['id', 'objectKey', 'isPublic', 'originalName'],
                        required: false,
                    },
                ],
                order: [['id', 'ASC']],
            })
            : []

        const resultQrBatchIdSet = new Set(resultQrBatchIds)
        const outputBundleMap = new Map<string, Array<AdjustmentDetailBundle & { piecesCount: number }>>()

        // Step 5: group generated bundles by QR batch for result config mapping.
        // The same generated bundle rows feed both `resultConfigs[].bundles` and `generatedBundles`.
        for (const bundle of generatedQrBundles as any[]) {
            if (resultQrBatchIdSet.has(bundle.QrBatchId)) {
                if (!outputBundleMap.has(bundle.QrBatchId)) {
                    outputBundleMap.set(bundle.QrBatchId, [])
                }

                outputBundleMap.get(bundle.QrBatchId)!.push({
                    id: bundle.id,
                    bundleCode: bundle.bundleCode,
                    piecesCount: Number(bundle.piecesCount),
                })
            }
        }

        // Result snapshots own the generated batch code, so we do not need a QR batch query.
        const batchCodeByQrBatchId = new Map<string, string>()
        for (const resultRow of resultRows as any[]) {
            batchCodeByQrBatchId.set(resultRow.QrBatchId, resultRow.snapBatchCode)
        }

        const generatedBundles: AdjustmentGeneratedBundle[] = []
        for (const bundle of generatedQrBundles as any[]) {
            // Bottom QR cards need live status, creation time, and File metadata.
            generatedBundles.push({
                id: bundle.id,
                bundleCode: bundle.bundleCode,
                QrBatchId: bundle.QrBatchId,
                batchCode: batchCodeByQrBatchId.get(bundle.QrBatchId) || '',
                piecesCount: Number(bundle.piecesCount),
                status: bundle.status,
                createdAt: bundle.createdAt,
                File: mapBundleFile(bundle.File),
            })
        }

        // Step 6: group source snapshot rows by RepackingGroupId.
        const sourceRowsByGroup = new Map<number, any[]>()
        for (const sourceRow of sourceRows as any[]) {
            if (sourceRow.RepackingGroupId == null) continue
            const groupId = Number(sourceRow.RepackingGroupId)

            if (!sourceRowsByGroup.has(groupId)) {
                sourceRowsByGroup.set(groupId, [])
            }

            sourceRowsByGroup.get(groupId)!.push(sourceRow)
        }

        // Step 7: group result snapshot rows by RepackingGroupId.
        const resultRowsByGroup = new Map<number, any[]>()
        for (const resultRow of resultRows as any[]) {
            if (resultRow.RepackingGroupId == null) continue
            const groupId = Number(resultRow.RepackingGroupId)

            if (!resultRowsByGroup.has(groupId)) {
                resultRowsByGroup.set(groupId, [])
            }

            resultRowsByGroup.get(groupId)!.push(resultRow)
        }

        // Step 8: assemble group response objects and UI-ready result config cards.
        const groups: AdjustmentDetailGroup[] = (groupRows as any[]).map((groupRow) => {
            const groupId = Number(groupRow.id)
            const groupResultRows = resultRowsByGroup.get(groupId) || []
            const sourceLengthMm = Number(groupRow.sourceLengthMm)

            const sourceBundles: AdjustmentDetailSourceBundle[] = (sourceRowsByGroup.get(groupId) || [])
                .map((sourceRow) => {
                    const piecesCount = Number(sourceRow.snapPiecesCount)

                    // Source bundle cards intentionally use snapshot values. The adjustment history remains stable
                    // even if the live QR bundle changes later.
                    return {
                        rowId: Number(sourceRow.id),
                        QrBundleId: sourceRow.QrBundleId,
                        bundleCode: sourceRow.snapBundleCode,
                        batchCode: sourceRow.snapBatchCode,
                        piecesCount,
                        totalLengthMm: sourceLengthMm * piecesCount,
                        previousStatus: sourceRow.previousStatus,
                        isStockDeducted: sourceRow.isStockDeducted,
                    }
                })

            const resultConfigs = groupResultRows.flatMap((resultRow) =>
                buildResultConfigs(resultRow, outputBundleMap.get(resultRow.QrBatchId) || [])
            )

            // Group summary comes from `tb_repacking_group` so FE can render Before/After/Length/Off-cut
            // without recomputing from source and result rows.
            return {
                id: groupId,
                groupNo: Number(groupRow.groupNo),
                ProductMasterId: groupRow.ProductMasterId,
                sourceItem: {
                    id: groupRow.SourceItemId,
                    itemCode: groupRow.sourceItemCode,
                    lengthMm: sourceLengthMm,
                    name: groupRow.snapItemName,
                    displaySpecification: groupRow.snapDisplaySpecification ?? null,
                },
                summary: {
                    sourceBundleCount: Number(groupRow.sourceTotalBundles),
                    resultBundleCount: Number(groupRow.resultTotalBundles),
                    sourceTotalPieces: Number(groupRow.sourceTotalPieces),
                    resultTotalPieces: Number(groupRow.resultTotalPieces),
                    sourceTotalLengthMm: Number(groupRow.sourceTotalLengthMm),
                    resultUsedLengthMm: Number(groupRow.resultUsedLengthMm),
                    offcutLengthMm: Number(groupRow.offcutLengthMm),
                },
                sourceBundles,
                resultConfigs,
            }
        })

        return {
            id: repacking.id,
            code: repacking.code,
            CreatedByAccountId: repacking.CreatedByAccountId,
            CreatedByAccount: repacking.CreatedByAccount
                ? {
                    id: repacking.CreatedByAccount.id,
                    fullName: repacking.CreatedByAccount.fullName,
                }
                : null,
            createdAt: repacking.createdAt,
            summary: sumSummary(groups),
            groups,
            generatedBundles,
        }
    }
}

export const getAdjustmentUseCase = new GetAdjustmentUseCase()
