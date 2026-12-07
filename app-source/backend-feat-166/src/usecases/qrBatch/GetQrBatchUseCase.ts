/**
 * GetQrBatchUseCase - Get a single QR batch by ID
 */
import { InferAttributes } from 'sequelize'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { QrBatchModel } from '../../models/QrBatchModel'
import { ItemModel } from '../../models/ItemModel'
import { ProductMasterModel } from '../../models/ProductMasterModel'
import { ProjectModel } from '../../models/ProjectModel'
import { AccountModel } from '../../models/AccountModel'
import { getBcProductionOrderCreateStatusLabel } from '../../constants/AppConstants'
import type { QrBatchDetailProgressFields } from '../../types/QrBatch'
import { loadQrBatchProgress } from './helpers/QrBatchProgressQueryHelper'

type GetQrBatchResult = InferAttributes<QrBatchModel> & QrBatchDetailProgressFields & {
    Item: Pick<InferAttributes<ItemModel>, 'id' | 'itemCode' | 'ProductMasterId' | 'lengthMm'> & {
        ProductMaster: Pick<
            InferAttributes<ProductMasterModel>,
            'id' | 'category' | 'name' | 'displaySpecification'
        >
    }
    Project: Pick<InferAttributes<ProjectModel>, 'id' | 'code' | 'name' | 'CustomerId'> | null
    CreatedByAccount: Pick<InferAttributes<AccountModel>, 'id' | 'fullName'> | null
    bcProductionOrderCreateStatusLabel: string | null
}

export class GetQrBatchUseCase {
    /**
     * Preserve the existing detail/404 contract and add current Stock In/Out in one aggregate.
     * Original totals and BC status/error fields remain separate from local milestone progress.
     */
    async execute(id: string): Promise<GetQrBatchResult> {
        const { QrBatch, Item, ProductMaster, Project, Account } = DB_PRIMARY

        const batch = await QrBatch.findByPk(id, {
            include: [
                {
                    model: Item,
                    as: 'Item',
                    required: true,
                    attributes: ['id', 'itemCode', 'ProductMasterId', 'lengthMm'],
                    include: [
                        {
                            model: ProductMaster,
                            as: 'ProductMaster',
                            required: true,
                            attributes: ['id', 'category', 'name', 'displaySpecification'],
                        },
                    ],
                },
                {
                    model: Project,
                    as: 'Project',
                    required: false,
                    attributes: ['id', 'code', 'name', 'CustomerId'],
                },
                {
                    model: Account,
                    as: 'CreatedByAccount',
                    required: false,
                    attributes: ['id', 'fullName'],
                },
            ],
        })

        if (!batch) {
            throw entityNotFound('QrBatch')
        }

        const record = batch.toJSON() as GetQrBatchResult
        const progress = await loadQrBatchProgress([batch.id], true)

        return {
            ...record,
            ...progress.get(batch.id)!,
            bcProductionOrderCreateStatusLabel: getBcProductionOrderCreateStatusLabel(
                record.bcProductionOrderCreateStatus
            ),
        }
    }
}

export const getQrBatchUseCase = new GetQrBatchUseCase()
