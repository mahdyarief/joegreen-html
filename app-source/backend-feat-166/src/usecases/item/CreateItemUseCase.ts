/**
 * CreateItemUseCase - Create item from Product Master and length
 * Idempotent: return existing if itemCode already exists.
 */
import { v7 as uuidv7 } from 'uuid'
import { Transaction } from 'sequelize'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { badRequest, entityNotFound } from '../../helpers/ErrorHelper'
import { PRODUCT_MASTER } from '../../constants/AppConstants'
import { CreateItemSchema, CreateItemDto } from '../../schemas/ItemSchema'
import { generateItemCode } from '../../helpers/ItemHelper'
import { validatePanelLength } from '../order/helpers/OrderValidationHelper'

interface CreateItemResult {
    id: string
    itemCode: string
}

export class CreateItemUseCase {
    async execute(
        input: unknown,
        options?: { transaction?: Transaction }
    ): Promise<CreateItemResult> {
        // 1) Validate input
        const dto = validateAllOrThrow(CreateItemSchema, input) as CreateItemDto

        const transaction = options?.transaction

        const { ProductMaster, Item } = DB_PRIMARY

        // 2) Load product master and validate status
        const product = await ProductMaster.findByPk(dto.ProductMasterId, {
            // transaction
        })
        if (!product) {
            throw entityNotFound('ProductMaster')
        }

        if (product.status !== PRODUCT_MASTER.STATUS.PUBLISHED) {
            throw badRequest('ProductNotPublished')
        }

        // 3) Validate category-specific rules and normalize length
        let lengthMm: number | null = null

        if (product.category === PRODUCT_MASTER.CATEGORY.PANEL) {
            if (dto.lengthMm == null) {
                throw badRequest('PanelLengthRequired')
            }

            validatePanelLength(
                dto.lengthMm,
                product.minLengthMm!,
                product.maxLengthMm!,
                product.lengthStepMm!
            )

            lengthMm = dto.lengthMm
        } else if (dto.lengthMm != null) {
            throw badRequest('AccessoryLengthNotAllowed')
        }

        // 4) Generate item code
        const itemCode = generateItemCode(product, lengthMm)

        // 5) Create item idempotently (return existing if already created)
        const [item] = await Item.findOrCreate({
            where: { itemCode },
            defaults: {
                id: uuidv7(),
                ProductMasterId: product.id,
                itemCode,
                lengthMm,
                stockPcs: 0,
            },
            transaction,
        })

        // 6) Return normalized response
        return {
            id: item.id,
            itemCode: item.itemCode,
        }
    }
}

export const createItemUseCase = new CreateItemUseCase()
