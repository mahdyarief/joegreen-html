/**
 * ListProductMastersUseCase - List Product Masters with pagination, search, and filters
 */
import { Op, WhereOptions, Sequelize } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { ListProductMastersQuerySchema } from '../../schemas/ProductMasterSchema'
import { ProductMasterModel } from '../../models/ProductMasterModel'
import { softDeleteQueryHelper } from '../../helpers/SoftDeleteQueryHelper'

type ProductMasterSource = 'BC' | 'E_ORDERING'

interface ProductMasterListItem {
    id: string
    category: string
    code: string
    name: string
    description: string | null
    displaySpecification: string | null
    dryWeightPerM2: number | null
    unitWeightKg: number | null
    status: string
    source: ProductMasterSource
    isImported: boolean
    ImageUploadId?: string | null
    ImageUpload?: {
        id: string
        objectKey: string
        isPublic: boolean
        originalName: string
        url: string
    } | null
    createdAt: Date
    updatedAt: Date | null
    deletedAt: Date | null
}

interface ListProductMastersResult {
    count: number
    records: ProductMasterListItem[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListProductMastersUseCase {
    async execute(query: unknown): Promise<ListProductMastersResult> {
        // 1. Validate query params
        const dto = validate(ListProductMastersQuerySchema, query)

        const { ProductMaster, Upload } = DB_PRIMARY

        // 2. Build where clause
        const where: WhereOptions<ProductMasterModel> = {}

        // Filter by category
        if (dto.category) {
            where.category = dto.category
        }

        // Filter by status
        if (dto.status) {
            where.status = dto.status
        }

        // Search by code, name, displaySpecification
        if (dto.search) {
            ; (where as any)[Op.or] = [
                { code: { [Op.like]: `%${dto.search}%` } },
                { name: { [Op.like]: `%${dto.search}%` } },
                { displaySpecification: { [Op.like]: `%${dto.search}%` } },
            ]
        }

        const scopeOptions = softDeleteQueryHelper.mergeWhere(where as Record<string, unknown>, dto.deletedScope)

        // 3. Query with pagination
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        const [products, count] = await Promise.all([
            ProductMaster.findAll({
                where: scopeOptions.where,
                paranoid: scopeOptions.paranoid,
                attributes: [
                    'id',
                    'category',
                    'code',
                    'name',
                    'description',
                    'displaySpecification',
                    'dryWeightPerM2',
                    'unitWeightKg',
                    'status',
                    'externalKey',
                    'isImported',
                    'ImageUploadId',
                    'createdAt',
                    'updatedAt',
                    'deletedAt',
                ],
                include: [
                    {
                        model: Upload,
                        as: 'ImageUpload',
                        attributes: ['id', 'objectKey', 'isPublic', 'originalName'],
                        required: false,
                    },
                ],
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
            }),
            ProductMaster.count({
                where: scopeOptions.where,
                paranoid: scopeOptions.paranoid,
            }),
        ])

        // 4. Transform to raw objects
        const records: ProductMasterListItem[] = products.map((product: ProductMasterModel) => {
            const json = product.toJSON() as any
            const { externalKey, ...rest } = json
            delete rest.ImageUpload
            const upload = product.ImageUpload as any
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
                ...rest,
                source: externalKey ? 'BC' : 'E_ORDERING',
                isImported: Boolean(json.isImported),
                deletedAt: product.deletedAt,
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
export const listProductMastersUseCase = new ListProductMastersUseCase()
