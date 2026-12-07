/**
 * UpdateAllowedProductSelfCollectionUseCase - Bulk update self-collection flag
 * for existing allowed products in a project whitelist.
 */
import { Op, QueryTypes, Transaction } from 'sequelize'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { badRequest, entityNotFound } from '../../helpers/ErrorHelper'
import { UpdateAllowedProductSelfCollectionSchema } from '../../schemas/ProjectSchema'

interface UpdateAllowedProductSelfCollectionResult {
    updatedCount: number
}

export class UpdateAllowedProductSelfCollectionUseCase {
    async execute(projectId: string, input: unknown): Promise<UpdateAllowedProductSelfCollectionResult> {
        // 1. Validate input
        const dto = validateAllOrThrow(UpdateAllowedProductSelfCollectionSchema, input)

        const { Project, ProjectAllowedProduct, sequelize } = DB_PRIMARY

        // 2. Validate project exists
        const project = await Project.findByPk(projectId, {
            attributes: ['id'],
        })

        if (!project) {
            throw entityNotFound('Project')
        }

        const productIds = dto.items.map((item) => item.ProductMasterId)

        // 3. Validate all items already exist in allowed products for this project
        const allowedProducts = await ProjectAllowedProduct.findAll({
            where: {
                ProjectId: projectId,
                ProductMasterId: { [Op.in]: productIds },
            },
            attributes: ['ProductMasterId'],
        })

        if (allowedProducts.length !== productIds.length) {
            throw badRequest('AllowedProductRequiredForSelfCollection')
        }

        // 4. Execute bulk update in transaction
        await sequelize.transaction(async (transaction: Transaction) => {
            // Use one SQL statement to avoid per-item UPDATE queries.
            const whenClauses = dto.items
                .map(
                    ({ ProductMasterId, selfCollectionEnabled }) =>
                        `WHEN ${sequelize.escape(ProductMasterId)} THEN ${selfCollectionEnabled ? 1 : 0}`
                )
                .join(' ')

            const inList = productIds
                .map((productId) => sequelize.escape(productId))
                .join(', ')

            const sql = `
                UPDATE tb_project_allowed_product
                SET selfCollectionEnabled = CASE ProductMasterId
                    ${whenClauses}
                    ELSE selfCollectionEnabled
                END
                WHERE ProjectId = :projectId
                  AND ProductMasterId IN (${inList})
            `

            await sequelize.query(sql, {
                replacements: { projectId },
                type: QueryTypes.UPDATE,
                transaction,
            })
        })

        return {
            updatedCount: dto.items.length,
        }
    }
}

export const updateAllowedProductSelfCollectionUseCase =
    new UpdateAllowedProductSelfCollectionUseCase()
