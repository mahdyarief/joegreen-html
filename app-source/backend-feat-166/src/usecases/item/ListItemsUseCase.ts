/**
 * ListItemsUseCase - List items with pagination, search, and filters
 */
import { Op, WhereOptions } from 'sequelize'
import config from '../../config/AllConfig'
import { validate } from '../../helpers/ZodHelper'
import { ListItemsQuerySchema, ListItemsQueryDto } from '../../schemas/ItemSchema'
import { ItemModel } from '../../models/ItemModel'
import { calculateTotalAreaM2 } from '../../helpers/ItemHelper'

interface ItemListRecord {
    id: string
    ProductMasterId: string
    itemCode: string
    lengthMm: number | null
    stockPcs: number
    createdAt: Date
    updatedAt: Date | null
    totalAreaM2: number | null
    ProductMaster: {
        id: string
        category: string
        name: string
        unitOfMeasure: string | null
        displaySpecification: string | null
        unitWeightKg: number | null
        widthMm: number | null
    }
}

interface ListItemsResult {
    count: number
    records: ItemListRecord[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListItemsUseCase {
    async execute(query: unknown): Promise<ListItemsResult> {
        // 1) Validate query params
        const dto = validate(ListItemsQuerySchema, query) as ListItemsQueryDto

        const { Item, ProductMaster } = DB_PRIMARY

        // 2) Build where clause
        const where: WhereOptions<ItemModel> = {}

        if (dto.search) {
            ; (where as any)[Op.or] = [
                { itemCode: { [Op.like]: `%${dto.search}%` } },
            ]
        }

        if (dto.category) {
            ; (where as any)['$ProductMaster.category$'] = dto.category
        }

        if (dto.lowStockOnly) {
            const threshold = config.env.ITEM_LOW_STOCK_THRESHOLD
            where.stockPcs = { [Op.lt]: threshold }
        }

        // 3) Pagination
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        // 4) Query items + count in parallel
        const [items, count] = await Promise.all([
            Item.findAll({
                where,
                include: [
                    {
                        model: ProductMaster,
                        as: 'ProductMaster',
                        required: true,
                        attributes: [
                            'id',
                            'category',
                            'name',
                            'unitOfMeasure',
                            'displaySpecification',
                            'unitWeightKg',
                            'widthMm',
                        ],
                    },
                ],
                limit: pageSize,
                offset,
                order: [
                    ['updatedAt', 'DESC'],
                ],
            }),
            Item.count({
                where,
                include: [
                    {
                        model: ProductMaster,
                        as: 'ProductMaster',
                        required: true,
                    },
                ],
            }),
        ])

        // 5) Build response records with derived totalAreaM2
        const records = await Promise.all(
            items.map(async (item: ItemModel) => {
                const json = item.toJSON() as any
                const product = json.ProductMaster

                const totalAreaM2 = calculateTotalAreaM2({
                    category: product?.category,
                    widthMm: product?.widthMm,
                    lengthMm: json.lengthMm,
                    stockPcs: json.stockPcs,
                })

                return {
                    ...json,
                    totalAreaM2,
                    ProductMaster: {
                        id: product.id,
                        category: product.category,
                        name: product.name,
                        unitOfMeasure: product.unitOfMeasure,
                        displaySpecification: product.displaySpecification,
                        widthMm: product.widthMm,
                        unitWeightKg: product.unitWeightKg,
                    },
                }
            })
        )

        // 6) Finalize pagination metadata
        const pageNum = Math.ceil(count / pageSize)

        return {
            count,
            records,
            page: dto.page,
            pageSize,
            pageNum,
        }
    }
}

export const listItemsUseCase = new ListItemsUseCase()
