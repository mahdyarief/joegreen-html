/**
 * ListItemsDropdownUseCase - Get items for dropdown
 */
import { Op } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { ItemsDropdownQueryDto, ItemsDropdownQuerySchema } from '../../schemas/DropdownSchema'
import { resolveItemDropdownPageSize } from './helpers/DropdownPageSizeHelper'

interface ItemDropdownItem {
    id: string
    ProductMasterId: string
    itemCode: string
    lengthMm: number | null
    ProductMaster: {
        category: string
        name: string
        displaySpecification: string | null
    }
}

/**
 * Return lightweight item options for dropdown/autocomplete screens.
 *
 * Design notes:
 * - uses prefix search on `itemCode` to stay index-friendly
 * - keeps payload small by selecting only fields needed by the UI
 * - applies a default limit because item volume can be much larger than
 *   other dropdown domains such as roles or projects
 */
export class ListItemsDropdownUseCase {
    async execute(query: unknown): Promise<ItemDropdownItem[]> {
        // 1) Validate query params.
        const dto = validate(ItemsDropdownQuerySchema, query) as ItemsDropdownQueryDto

        const { Item, ProductMaster } = DB_PRIMARY

        // 2) Build item and product filters.
        const where: any = {}
        const productMasterWhere: any = {}

        if (dto.search) {
            where.itemCode = { [Op.like]: `${dto.search}%` }
        }

        if (dto.category) {
            productMasterWhere.category = dto.category
        }

        // 3) Apply explicit limit, with a safe default for dropdown usage.
        const pageSize = resolveItemDropdownPageSize(dto.pageSize)

        // 4) Query only the columns required by the dropdown UI.
        const items = await Item.findAll({
            where,
            attributes: ['id', 'ProductMasterId', 'itemCode', 'lengthMm'],
            include: [
                {
                    model: ProductMaster,
                    as: 'ProductMaster',
                    required: true,
                    where: productMasterWhere,
                    attributes: ['category', 'name', 'displaySpecification'],
                },
            ],
            order: [['id', 'DESC']],
            limit: pageSize,
        })

        // 5) Normalize the lightweight dropdown response shape.
        return items.map((item: any) => ({
            id: item.id,
            ProductMasterId: item.ProductMasterId,
            itemCode: item.itemCode,
            lengthMm: item.lengthMm ?? null,
            ProductMaster: {
                category: item.ProductMaster.category,
                name: item.ProductMaster.name,
                displaySpecification: item.ProductMaster.displaySpecification ?? null,
            },
        }))
    }
}

export const listItemsDropdownUseCase = new ListItemsDropdownUseCase()
