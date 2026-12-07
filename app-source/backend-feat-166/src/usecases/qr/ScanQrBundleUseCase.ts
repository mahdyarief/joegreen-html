/**
 * ScanQrBundleUseCase - Get bundle details by bundleCode for QR scanning
 */
import { validate } from '../../helpers/ZodHelper'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { ScanQrBundleParamSchema } from '../../schemas/QrSchema'

interface ScanQrBundleResult {
    id: string
    bundleCode: string
    QrBatchId: string
    piecesCount: number
    status: string
    Batch: {
        id: string
        batchCode: string
        totalBundles: number
        totalPieces: number
        ItemId: string
        ProjectId: string | null
        BcReleasedProdOrderLineId: string | null
        bcProdOrderNo: string | null
        bcProdOrderLineNo: number | null
        bcItemNo: string | null
        bcItemDescription: string | null
        bcUom: string | null
        bcUom2nd: string | null
        bcActualResourceCode: string | null
        bcActualResourceName: string | null
    }
    Item: {
        id: string
        itemCode: string
        lengthMm: number | null
    }
    ProductMaster: {
        id: string
        category: string
        code: string
        name: string
        displaySpecification: string | null
        unitOfMeasure: string | null
        unitWeightKg: number | null
        lengthStepMm: number | null
        minLengthMm: number | null
        maxLengthMm: number | null

    }
}

/**
 * Use case for scanning one QR bundle code.
 */
export class ScanQrBundleUseCase {
    /**
     * Scan one QR bundle and return stock-in-ready bundle, item, product, and BC mapping snapshots.
     *
     * @param params - Route params containing bundle code.
     * @returns Bundle details used by Stock In UI.
     */
    async execute(params: unknown): Promise<ScanQrBundleResult> {
        const { code } = validate(ScanQrBundleParamSchema, params)

        const { QrBundle, QrBatch, Item, ProductMaster } = DB_PRIMARY

        // Step 1: query the bundle with nested associations using only required columns.
        const bundle = await QrBundle.findOne({
            where: { bundleCode: code },
            attributes: ['id', 'bundleCode', 'QrBatchId', 'piecesCount', 'status'],
            include: [
                {
                    model: QrBatch,
                    as: 'QrBatch',
                    attributes: [
                        'id',
                        'batchCode',
                        'totalBundles',
                        'totalPieces',
                        'ItemId',
                        'ProjectId',
                        'BcReleasedProdOrderLineId',
                        'bcProdOrderNo',
                        'bcProdOrderLineNo',
                        'bcItemNo',
                        'bcItemDescription',
                        'bcUom',
                        'bcUom2nd',
                        'bcActualResourceCode',
                        'bcActualResourceName',
                    ],
                    include: [
                        {
                            model: Item,
                            as: 'Item',
                            attributes: ['id', 'itemCode', 'lengthMm'],
                            include: [
                                {
                                    model: ProductMaster,
                                    as: 'ProductMaster',
                                    attributes: ['id', 'category', 'code', 'name', 'displaySpecification', 'unitOfMeasure', 'unitWeightKg', 'lengthStepMm', 'minLengthMm', 'maxLengthMm'],
                                },
                            ],
                        },
                    ],
                },
            ],
        })

        if (!bundle) {
            throw entityNotFound('QrBundle')
        }

        const batch = bundle.QrBatch
        const item = batch?.Item
        const productMaster = item?.ProductMaster

        // Step 2: flatten the response so FE does not need to understand Sequelize associations.
        return {
            id: bundle.id,
            bundleCode: bundle.bundleCode,
            QrBatchId: bundle.QrBatchId,
            piecesCount: bundle.piecesCount,
            status: bundle.status,
            Batch: {
                id: batch.id,
                batchCode: batch.batchCode,
                totalBundles: batch.totalBundles,
                totalPieces: batch.totalPieces,
                ItemId: batch.ItemId,
                ProjectId: batch.ProjectId,
                BcReleasedProdOrderLineId: batch.BcReleasedProdOrderLineId,
                bcProdOrderNo: batch.bcProdOrderNo,
                bcProdOrderLineNo: batch.bcProdOrderLineNo,
                bcItemNo: batch.bcItemNo,
                bcItemDescription: batch.bcItemDescription,
                bcUom: batch.bcUom,
                bcUom2nd: batch.bcUom2nd,
                bcActualResourceCode: batch.bcActualResourceCode,
                bcActualResourceName: batch.bcActualResourceName,
            },
            Item: {
                id: item.id,
                itemCode: item.itemCode,
                lengthMm: item.lengthMm ? Number(item.lengthMm) : null,
            },
            ProductMaster: {
                id: productMaster.id,
                category: productMaster.category,
                code: productMaster.code,
                name: productMaster.name,
                displaySpecification: productMaster.displaySpecification,
                unitOfMeasure: productMaster.unitOfMeasure,
                unitWeightKg: productMaster.unitWeightKg ? Number(productMaster.unitWeightKg) : null,
                lengthStepMm: productMaster.lengthStepMm ? Number(productMaster.lengthStepMm) : null,
                minLengthMm: productMaster.minLengthMm ? Number(productMaster.minLengthMm) : null,
                maxLengthMm: productMaster.maxLengthMm ? Number(productMaster.maxLengthMm) : null,
            },
        }
    }
}

export const scanQrBundleUseCase = new ScanQrBundleUseCase()
