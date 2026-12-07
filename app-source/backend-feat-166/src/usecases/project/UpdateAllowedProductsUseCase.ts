/**
 * UpdateAllowedProductsUseCase - Add/Remove products from project whitelist
 * PATCH delta approach with add + remove arrays
 * Uses transaction for atomicity
 */
import { Op, Transaction } from 'sequelize'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { badRequest, entityNotFound, validationError } from '../../helpers/ErrorHelper'
import { UpdateAllowedProductsSchema } from '../../schemas/ProjectSchema'
import { PRODUCT_MASTER } from '../../constants/AppConstants'

interface UpdateAllowedProductsResult {
    addedCount: number
    removedCount: number
}

export class UpdateAllowedProductsUseCase {
    async execute(projectId: string, input: unknown): Promise<UpdateAllowedProductsResult> {
        // 1. Validate input
        const dto = validateAllOrThrow(UpdateAllowedProductsSchema, input)

        const { Project, ProductMaster, ProjectAllowedProduct, sequelize } = DB_PRIMARY

        // 2. Validate project exists
        const project = await Project.findByPk(projectId, {
            attributes: ['id', 'externalKey'],
        })

        if (!project) {
            throw entityNotFound('Project')
        }

        if (project.externalKey) {
            throw badRequest('ProjectAllowedProductsManagedByBc')
        }

        // 3. Validate all add IDs are PUBLISHED products
        if (dto.add.length > 0) {
            const validCount = await ProductMaster.count({
                where: {
                    id: { [Op.in]: dto.add },
                    status: PRODUCT_MASTER.STATUS.PUBLISHED,
                },
            })

            if (validCount !== dto.add.length) {
                throw validationError('ProductNotPublished')
            }
        }

        // 4. Execute in transaction for atomicity
        const result = await sequelize.transaction(async (transaction: Transaction) => {
            let removedCount = 0
            let addedCount = 0

            // 4a. Process removes
            if (dto.remove.length > 0) {
                removedCount = await ProjectAllowedProduct.destroy({
                    where: {
                        ProjectId: projectId,
                        ProductMasterId: { [Op.in]: dto.remove },
                    },
                    transaction,
                })
            }

            // 4b. Process adds (ignore duplicates)
            if (dto.add.length > 0) {
                const records = dto.add.map(productMasterId => ({
                    ProjectId: projectId,
                    ProductMasterId: productMasterId,
                }))

                await ProjectAllowedProduct.bulkCreate(records, {
                    ignoreDuplicates: true,
                    transaction,
                })

                addedCount = dto.add.length
            }

            return { addedCount, removedCount }
        })

        return result
    }
}

// Singleton export
export const updateAllowedProductsUseCase = new UpdateAllowedProductsUseCase()
