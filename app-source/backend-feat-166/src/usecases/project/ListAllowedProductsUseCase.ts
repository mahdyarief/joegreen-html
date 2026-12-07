/**
 * ListAllowedProductsUseCase - List all published products with isAllowed flag
 * Uses LEFT JOIN on project allowed products so membership and self-collection
 * flags are resolved from the same joined row.
 */
import { Op, WhereOptions, Sequelize, literal, QueryTypes } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { ListAllowedProductsQuerySchema } from '../../schemas/ProjectSchema'
import { ProductMasterModel } from '../../models/ProductMasterModel'
import { PRODUCT_MASTER } from '../../constants/AppConstants'

// Response item type
interface AllowedProductItem {
    id: string
    code: string
    name: string
    description: string | null
    category: string
    displaySpecification: string | null
    dryWeightPerM2: number | null
    unitWeightKg: number | null
    status: string
    isAllowed: boolean
    selfCollectionEnabled: boolean
    bsoLineCount: number
    bsoLineSummary: Array<{
        bcBlanketOrderNo: string
        bcBlanketOrderLineNo: number
        bcBlanketOrderLineItemNo: string | null
        lengthMm: number | null
        status: 'ACTIVE' | 'INACTIVE'
    }>
}

interface ListAllowedProductsResult {
    count: number
    records: AllowedProductItem[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListAllowedProductsUseCase {
    /**
     * Lists published products and annotates project allowlist/BSO metadata.
     */
    async execute(projectId: string, query: unknown): Promise<ListAllowedProductsResult> {
        // 1. Validate query params
        const dto = validate(ListAllowedProductsQuerySchema, query)

        const { Project, ProductMaster, ProjectAllowedProduct, sequelize } = DB_PRIMARY

        // 2. Validate project exists
        const project = await Project.findByPk(projectId, {
            attributes: ['id'],
        })

        if (!project) {
            throw entityNotFound('Project')
        }

        // 3. Build where clause for ProductMaster
        const where: WhereOptions<ProductMasterModel> = {
            status: PRODUCT_MASTER.STATUS.PUBLISHED,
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

        // 4. Apply allowed/not-allowed filter against the joined whitelist row.
        const whereWithAllowedFilter: WhereOptions<ProductMasterModel> = { ...where }
        if (dto.isAllowed === true) {
            ; (whereWithAllowedFilter as any)['$AllowedProductEntries.id$'] = { [Op.ne]: null }
        } else if (dto.isAllowed === false) {
            ; (whereWithAllowedFilter as any)['$AllowedProductEntries.id$'] = null
        }

        const allowedProductInclude = {
            model: ProjectAllowedProduct,
            as: 'AllowedProductEntries',
            attributes: ['id', 'selfCollectionEnabled'],
            where: { ProjectId: projectId },
            required: false, // LEFT JOIN keeps not-allowed products visible by default
        }

        // 5. Pagination
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        // 6. Query with identical filter for count + records
        const count = await ProductMaster.count({
            where: whereWithAllowedFilter,
            include: [allowedProductInclude],
            distinct: true,
        })

        const products = await ProductMaster.findAll({
            where: whereWithAllowedFilter,
            include: [allowedProductInclude],
            attributes: [
                'id',
                'code',
                'name',
                'description',
                'category',
                'panelType',
                'displaySpecification',
                'dryWeightPerM2',
                'unitWeightKg',
                'status',
                [literal('`AllowedProductEntries`.`id`'), 'ProjectAllowedProductId'],
                [literal('CASE WHEN `AllowedProductEntries`.`id` IS NULL THEN false ELSE true END'), 'isAllowed'],
                [literal('COALESCE(`AllowedProductEntries`.`selfCollectionEnabled`, false)'), 'selfCollectionEnabled'],
            ],
            limit: pageSize,
            offset,
            subQuery: false,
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

        const allowedProductEntryIds = products
            .map((product: any) => product.getDataValue('ProjectAllowedProductId'))
            .filter(Boolean) as number[]
        const uniqueAllowedProductEntryIds = [...new Set(allowedProductEntryIds)]
        const bsoLineSummaryByAllowedProductId = new Map<
            number,
            AllowedProductItem['bsoLineSummary']
        >()

        // 7. Load BSO line summaries in one query for the products on this page only.
        if (uniqueAllowedProductEntryIds.length > 0) {
            const bsoLineRows = (await sequelize.query(
                `
                SELECT
                    ProjectAllowedProductId,
                    bcBlanketOrderNo,
                    bcBlanketOrderLineNo,
                    bcBlanketOrderLineItemNo,
                    lengthMm,
                    isActiveFromBc
                FROM tb_project_bso_line_product
                WHERE ProjectAllowedProductId IN (:allowedProductEntryIds)
                ORDER BY bcBlanketOrderLineNo ASC
                `,
                {
                    replacements: {
                        allowedProductEntryIds: uniqueAllowedProductEntryIds,
                    },
                    type: QueryTypes.SELECT,
                }
            )) as Array<{
                ProjectAllowedProductId: number | string
                bcBlanketOrderNo: string
                bcBlanketOrderLineNo: number | string
                bcBlanketOrderLineItemNo: string | null
                lengthMm: number | string | null
                isActiveFromBc: boolean | number
            }>

            // Group rows in memory to avoid one lookup per allowed product row.
            for (const row of bsoLineRows) {
                const key = Number(row.ProjectAllowedProductId)
                const summary = bsoLineSummaryByAllowedProductId.get(key) || []
                summary.push({
                    bcBlanketOrderNo: row.bcBlanketOrderNo,
                    bcBlanketOrderLineNo: Number(row.bcBlanketOrderLineNo),
                    bcBlanketOrderLineItemNo: row.bcBlanketOrderLineItemNo ?? null,
                    lengthMm: row.lengthMm == null ? null : Number(row.lengthMm),
                    status: row.isActiveFromBc === true || row.isActiveFromBc === 1 ? 'ACTIVE' : 'INACTIVE',
                })
                bsoLineSummaryByAllowedProductId.set(key, summary)
            }
        }

        // 8. Transform to response format with joined allowed flags and BSO summaries.
        const records: AllowedProductItem[] = products.map((product: any) => {
            const json = product.toJSON()
            const projectAllowedProductId = Number(product.getDataValue('ProjectAllowedProductId'))
            const bsoLineSummary = bsoLineSummaryByAllowedProductId.get(projectAllowedProductId) || []
            const isAllowed = json.isAllowed === true || json.isAllowed === 1 || json.isAllowed === '1'
            const selfCollectionEnabled =
                json.selfCollectionEnabled === true ||
                json.selfCollectionEnabled === 1 ||
                json.selfCollectionEnabled === '1'

            return {
                id: json.id,
                code: json.code,
                name: json.name,
                description: json.description,
                category: json.category,
                displaySpecification: json.displaySpecification,
                dryWeightPerM2: json.dryWeightPerM2 ? Number(json.dryWeightPerM2) : null,
                unitWeightKg: json.unitWeightKg ? Number(json.unitWeightKg) : null,
                status: json.status,
                isAllowed,
                selfCollectionEnabled,
                bsoLineCount: bsoLineSummary.length,
                bsoLineSummary,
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
export const listAllowedProductsUseCase = new ListAllowedProductsUseCase()
