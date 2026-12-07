/**
 * ListQrBundlesUseCase - List QR bundles with pagination and filters
 */
import { WhereOptions } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { ListQrBundlesQuerySchema, ListQrBundlesQueryDto } from '../../schemas/QrBundleSchema'
import { QrBundleModel } from '../../models/QrBundleModel'
import { buildUploadUrl } from '../../helpers/UploadHelper'

interface ListQrBundlesResult {
    count: number
    records: any[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListQrBundlesUseCase {
    async execute(query: unknown): Promise<ListQrBundlesResult> {
        // 1) Validate query params
        const dto = validate(ListQrBundlesQuerySchema, query) as ListQrBundlesQueryDto

        const { QrBundle, Upload } = DB_PRIMARY

        // 2) Build where clause
        const where: WhereOptions<QrBundleModel> = {}

        if (dto.QrBatchId) {
            where.QrBatchId = dto.QrBatchId
        }

        if (dto.bundleCode) {
            where.bundleCode = dto.bundleCode
        }

        // 3) Pagination (optional)
        const usePagination = dto.page !== undefined && dto.pageSize !== undefined
        const page = dto.page ?? 1
        const pageSize = dto.pageSize ?? 10
        const offset = usePagination ? (page - 1) * pageSize : undefined

        // 4) Query bundles (count only when paginated)
        const bundlesQuery = QrBundle.findAll({
            where,
            include: [
                {
                    model: Upload,
                    as: 'File',
                    attributes: ['id', 'objectKey', 'isPublic', 'originalName'],
                    required: false,
                },
            ],
            limit: usePagination ? pageSize : undefined,
            offset,
            order: [['bundleCode', 'ASC']],
        })

        const [bundles, count] = usePagination
            ? await Promise.all([bundlesQuery, QrBundle.count({ where })])
            : [await bundlesQuery, 0]

        const totalCount = usePagination ? count : bundles.length

        // 5) Attach URL for file (if any)
        //to do perabiki vitual url di model
        const records = bundles.map((bundle: any) => {
            const json = bundle.toJSON()
            const file = json.File
            json.File = file
                ? {
                    ...file,
                    url: buildUploadUrl({
                        id: file.id,
                        objectKey: file.objectKey,
                        isPublic: file.isPublic ?? false,
                    }),
                }
                : null
            return json
        })

        const pageNum = usePagination ? Math.ceil(totalCount / pageSize) : 1
        const responsePageSize = usePagination ? pageSize : totalCount

        return {
            count: totalCount,
            records,
            page,
            pageSize: responsePageSize,
            pageNum,
        }
    }
}

export const listQrBundlesUseCase = new ListQrBundlesUseCase()
