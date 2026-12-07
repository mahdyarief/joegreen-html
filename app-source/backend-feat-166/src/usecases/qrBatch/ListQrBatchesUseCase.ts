/**
 * ListQrBatchesUseCase - List QR batches with pagination, search, and filters
 */
import { InferAttributes, Op, WhereOptions } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { ListQrBatchesQuerySchema, ListQrBatchesQueryDto } from '../../schemas/QrBatchSchema'
import { QrBatchModel } from '../../models/QrBatchModel'
import { ItemModel } from '../../models/ItemModel'
import { ProductMasterModel } from '../../models/ProductMasterModel'
import { AccountModel } from '../../models/AccountModel'
import { getBcProductionOrderCreateStatusLabel } from '../../constants/AppConstants'
import type { QrBatchListProgressFields } from '../../types/QrBatch'
import { loadQrBatchProgress, qrBatchStockInStatusPredicate } from './helpers/QrBatchProgressQueryHelper'

type QrBatchListRecord = InferAttributes<QrBatchModel> & QrBatchListProgressFields & {
    Item: Pick<InferAttributes<ItemModel>, 'id' | 'itemCode' | 'ProductMasterId' | 'lengthMm'> & {
        ProductMaster: Pick<
            InferAttributes<ProductMasterModel>,
            'id' | 'category' | 'name' | 'displaySpecification'
        >
    }
    CreatedByAccount: Pick<InferAttributes<AccountModel>, 'id' | 'fullName'> | null
    bcProductionOrderCreateStatusLabel: string | null
}

interface ListQrBatchesResult {
    count: number
    records: QrBatchListRecord[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListQrBatchesUseCase {
    /**
     * List QR batches with the lightweight fields needed by the table view.
     *
     * Detail-only BC error text is stripped from list records to keep the list
     * response small and avoid exposing long messages in table payloads.
     * Stock In filtering belongs to both page and count; progress enrichment is page-bounded.
     */
    async execute(query: unknown): Promise<ListQrBatchesResult> {
        // Step 1: Validate optional status and pagination before building the shared filter.
        const dto = validate(ListQrBatchesQuerySchema, query) as ListQrBatchesQueryDto

        const { QrBatch, Item, ProductMaster, Account } = DB_PRIMARY

        // Build a simple where clause; text search uses included Item/Product aliases.
        const where: WhereOptions<QrBatchModel> & { [Op.and]?: ReturnType<typeof qrBatchStockInStatusPredicate> } = {}

        if (dto.stockInStatus !== undefined) {
            // Omitted means All: do not add milestone predicates to ordinary list requests.
            where[Op.and] = qrBatchStockInStatusPredicate(dto.stockInStatus)
        }

        if (dto.ItemId) {
            where.ItemId = dto.ItemId
        }

        if (dto.ProjectId) {
            where.ProjectId = dto.ProjectId
        }

        if (dto.search) {
            const searchValue = `%${dto.search}%`
            ; (where as any)[Op.or] = [
                { batchCode: { [Op.like]: searchValue } },
                { '$Item.itemCode$': { [Op.like]: searchValue } },
                { '$Item.ProductMaster.name$': { [Op.like]: searchValue } },
            ]
        }

        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        // Step 2: Read page/count with the same filter and a stable ID tie-break.
        // These independent reads are not a shared snapshot during concurrent stock changes.
        const [batches, count]: [QrBatchModel[], number] = await Promise.all([
            QrBatch.findAll({
                where,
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
                        model: Account,
                        as: 'CreatedByAccount',
                        required: false,
                        attributes: ['id', 'fullName'],
                    },
                ],
                limit: pageSize,
                offset,
                order: [['createdAt', 'DESC'], ['id', 'DESC']],
            }),
            QrBatch.count({
                where,
                include: [
                    {
                        model: Item,
                        as: 'Item',
                        required: true,
                        include: [
                            {
                                model: ProductMaster,
                                as: 'ProductMaster',
                                required: true,
                            },
                        ],
                    },
                ],
            }),
        ])

        const pageNum = Math.ceil(count / pageSize)
        // Step 3: Enrich this page with one aggregate, never one query per batch.
        const progress = await loadQrBatchProgress(batches.map((batch) => batch.id))

        return {
            count,
            records: batches.map((batch: QrBatchModel) => {
                const { validBundles, invalidBundles, stockIn } = progress.get(batch.id)!
                return {
                    ...this.mapRecord(batch as unknown as QrBatchListRecord),
                    validBundles, invalidBundles, stockIn,
                }
            }),
            page: dto.page,
            pageSize,
            pageNum,
        }
    }

    /** Add backend-owned BC status label and remove detail-only error fields from list rows. */
    private mapRecord(batch: QrBatchListRecord): QrBatchListRecord {
        const record = typeof (batch as any).toJSON === 'function'
            ? (batch as any).toJSON()
            : batch
        const publicRecord = { ...record }
        delete (publicRecord as any).bcProductionOrderCreateError

        return {
            ...publicRecord,
            bcProductionOrderCreateStatusLabel: getBcProductionOrderCreateStatusLabel(
                record.bcProductionOrderCreateStatus
            ),
        } as QrBatchListRecord
    }
}

export const listQrBatchesUseCase = new ListQrBatchesUseCase()
