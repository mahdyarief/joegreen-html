/**
 * ListAvailableProductsUseCase - List products available for order
 * Returns only products in project's allowed whitelist.
 * SELF_COLLECTION is restricted to allowed products with selfCollectionEnabled=true.
 */
import { Op, WhereOptions, InferAttributes, Sequelize, QueryTypes } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { accessDenied, badRequest, entityNotFound } from '../../helpers/ErrorHelper'
import { ListAvailableProductsQuerySchema } from '../../schemas/OrderSchema'
import { ProductMasterModel } from '../../models/ProductMasterModel'
import { ORDER, PRODUCT_MASTER } from '../../constants/AppConstants'
import { isExternalAccount } from '../../helpers/AuthContextHelper'

type AvailableProductItem = Omit<InferAttributes<ProductMasterModel>, 'everPublished'> & {
    ImageUpload?: {
        id: string
        objectKey: string
        isPublic: boolean
        originalName: string
        url: string
    } | null
    availableLengths: number[]
}

type ProjectAllowedLengthRow = {
    ProductMasterId: string
    lengthMm: number | string
}

interface ListAvailableProductsResult {
    count: number
    records: AvailableProductItem[]
    page: number
    pageSize: number
    pageNum: number
}

interface ListAvailableProductsExecuteParams {
    query: unknown
    customerId?: string | null
    activeProjectId?: string | null
}

export class ListAvailableProductsUseCase {
    /**
     * Load project-scoped panel length options in one query for the current page.
     * These are UI-safe order options; BSO ids/numbers stay internal to backend.
     */
    private async loadAvailableLengthsByProduct(params: {
        projectId: string
        productMasterIds: string[]
    }): Promise<Map<string, number[]>> {
        if (params.productMasterIds.length === 0) {
            return new Map()
        }

        const { sequelize } = DB_PRIMARY
        const rows = await sequelize.query<ProjectAllowedLengthRow>(
            `
                SELECT
                    ProductMasterId,
                    lengthMm
                FROM tb_project_bso_line_product
                WHERE ProjectId = :projectId
                  AND ProductMasterId IN (:productMasterIds)
                  AND isActiveFromBc = TRUE
                  AND lengthMm IS NOT NULL
                ORDER BY ProductMasterId ASC, lengthMm ASC
            `,
            {
                replacements: {
                    projectId: params.projectId,
                    productMasterIds: params.productMasterIds,
                },
                type: QueryTypes.SELECT,
            }
        )

        const lengthsByProductId = new Map<string, number[]>()
        const seenKeys = new Set<string>()

        for (const row of rows) {
            const lengthMm = Number(row.lengthMm)
            if (!Number.isFinite(lengthMm)) {
                continue
            }

            const dedupeKey = `${row.ProductMasterId}:${lengthMm}`
            if (seenKeys.has(dedupeKey)) {
                continue
            }

            seenKeys.add(dedupeKey)
            const lengths = lengthsByProductId.get(row.ProductMasterId) ?? []
            lengths.push(lengthMm)
            lengthsByProductId.set(row.ProductMasterId, lengths)
        }

        return lengthsByProductId
    }

    async execute(params: ListAvailableProductsExecuteParams): Promise<ListAvailableProductsResult> {
        // 1. Validate query params
        const dto = validate(ListAvailableProductsQuerySchema, params.query)
        const projectId = dto.ProjectId

        // ProjectId is explicit so internal/admin can resolve products without active project context.
        if (!projectId) {
            throw badRequest('ProjectIdRequired')
        }

        // External accounts are still scoped to their active project session.
        if (isExternalAccount({ CustomerId: params.customerId })) {
            if (!params.activeProjectId) {
                throw accessDenied('ProjectContextRequired')
            }

            if (projectId !== params.activeProjectId) {
                throw accessDenied('InvalidProjectSelection')
            }
        }

        const { Project, ProductMaster, ProjectAllowedProduct, Upload } = DB_PRIMARY

        // 2. Validate project exists
        const project = await Project.findByPk(projectId, {
            attributes: ['id'],
        })

        if (!project) {
            throw entityNotFound('Project')
        }

        // 3. Build where clause for ProductMaster
        const where: WhereOptions<ProductMasterModel> = {
            status: dto.status,
        }

        // Category filter
        if (dto.category) {
            where.category = dto.category
        }

        // Search by code or name
        if (dto.search) {
            ; (where as any)[Op.or] = [
                { code: { [Op.like]: `%${dto.search}%` } },
                { name: { [Op.like]: `%${dto.search}%` } },
            ]
        }

        // 4. Pagination
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        const allowedProductInclude = {
            model: ProjectAllowedProduct,
            as: 'AllowedProductEntries',
            where: {
                ProjectId: projectId,
                ...(dto.fulfillmentMethod === ORDER.FULFILLMENT_METHOD.SELF_COLLECTION
                    ? { selfCollectionEnabled: true }
                    : {}),
                [Op.and]: [
                    Sequelize.where(
                        Sequelize.literal(`
                            EXISTS (
                                SELECT 1
                                FROM tb_project_bso_line_product pbslp
                                WHERE pbslp.ProjectAllowedProductId = \`AllowedProductEntries\`.\`id\`
                                  AND pbslp.isActiveFromBc = TRUE
                            )
                        `),
                        true
                    ),
                ],
            },
            required: true, // INNER JOIN - only allowed products
            attributes: [],
        }

        // 5. Query with INNER JOIN - count and findAll separately
        const count = await ProductMaster.count({
            where,
            include: [allowedProductInclude],
            distinct: true,
        })

        const products = await ProductMaster.findAll({
            where,
            include: [
                allowedProductInclude,
                {
                    model: Upload,
                    as: 'ImageUpload',
                    attributes: ['id', 'objectKey', 'isPublic', 'originalName'],
                    required: false,
                },
            ],
            attributes: { exclude: ['everPublished'] },
            limit: pageSize,
            offset,
            order: [
                [
                    Sequelize.literal(`
                        CASE panelType
                            WHEN 'XS' THEN 1
                            WHEN 'X3' THEN 2
                            WHEN 'X2' THEN 3
                            WHEN 'X1' THEN 4
                            WHEN 'UL' THEN 5
                            ELSE 99
                        END
                    `),
                    'ASC',
                ],
                ['code', 'DESC'],
            ],
        })

        const productMasterIdsOnPage = products.map((product: any) => product.id)

        // BSO-derived length options are loaded only for the current page so the
        // endpoint keeps its existing pagination cost profile.
        const availableLengthsByProductId = await this.loadAvailableLengthsByProduct({
            projectId,
            productMasterIds: productMasterIdsOnPage,
        })

        // 6. Transform to response format (convert DECIMAL to Number)
        const records: AvailableProductItem[] = products.map((product: any) => {
            const json = product.toJSON()
            const upload = product.ImageUpload
            const imageUpload = upload
                ? {
                    id: upload.id,
                    objectKey: upload.objectKey,
                    isPublic: upload.isPublic,
                    originalName: upload.originalName,
                    url: upload.url,
                }
                : null

            return {
                ...json,
                dryWeightPerM2: json.dryWeightPerM2 ? Number(json.dryWeightPerM2) : null,
                unitWeightKg: json.unitWeightKg ? Number(json.unitWeightKg) : null,
                availableLengths:
                    json.category === PRODUCT_MASTER.CATEGORY.PANEL
                        ? availableLengthsByProductId.get(json.id) ?? []
                        : [],
                ImageUpload: imageUpload,
            }
        })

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

// Singleton export
export const listAvailableProductsUseCase = new ListAvailableProductsUseCase()
