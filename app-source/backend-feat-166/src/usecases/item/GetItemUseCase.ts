/**
 * GetItemUseCase - Get a single item by ID
 */
import { InferAttributes } from 'sequelize'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { calculateTotalAreaM2 } from '../../helpers/ItemHelper'
import { ItemModel } from '../../models/ItemModel'
import { ProductMasterModel } from '../../models/ProductMasterModel'

type ProductMasterSummary = Pick<
    InferAttributes<ProductMasterModel>,
    | 'id'
    | 'category'
    | 'name'
    | 'description'
    | 'panelType'
    | 'unitOfMeasure'
    | 'displaySpecification'
    | 'unitWeightKg'
    | 'widthMm'
>

type GetItemResult = InferAttributes<ItemModel> & {
    totalAreaM2: number | null
    ProductMaster: ProductMasterSummary
}

export class GetItemUseCase {
    async execute(id: string): Promise<GetItemResult> {
        const { Item, ProductMaster } = DB_PRIMARY

        // 1) Load item with product master
        const item = await Item.findByPk(id, {
            include: [
                {
                    model: ProductMaster,
                    as: 'ProductMaster',
                    required: true,
                    attributes: [
                        'id',
                        'category',
                        'name',
                        'description',
                        'panelType',
                        'unitOfMeasure',
                        'displaySpecification',
                        'unitWeightKg',
                        'widthMm',
                    ],
                },
            ],
        })

        // 2) Guard not found
        if (!item) {
            throw entityNotFound('Item')
        }

        // 3) Normalize response shape
        const json = item.toJSON() as GetItemResult
        const totalAreaM2 = calculateTotalAreaM2({
            category: json.ProductMaster?.category,
            widthMm: json.ProductMaster?.widthMm,
            lengthMm: json.lengthMm,
            stockPcs: json.stockPcs,
        })

        return {
            ...json,
            totalAreaM2,
        }
    }
}

export const getItemUseCase = new GetItemUseCase()
