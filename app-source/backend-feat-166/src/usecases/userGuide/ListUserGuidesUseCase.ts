import { Op, WhereOptions } from 'sequelize'
import { USER_GUIDE } from '../../constants/AppConstants'
import { validate } from '../../helpers/ZodHelper'
import { UserGuideModel } from '../../models/UserGuideModel'
import {
    ListUserGuidesQueryDto,
    ListUserGuidesQuerySchema,
} from '../../schemas/UserGuideSchema'
import { mapUserGuideResponse } from './helpers/UserGuideResponseMapper'
import { UserGuideAccessContext } from './helpers/UserGuideAccessHelper'
import { loadUserGuideVisibleRoles } from './helpers/UserGuideVisibleRoleLoader'

/** Reads User Guides for the settings list view. */
export class ListUserGuidesUseCase {
    /** Returns a paginated guide list with fixed upload joins and no per-record queries. */
    async execute(query: unknown, accessContext: UserGuideAccessContext) {
        const dto = validate<ListUserGuidesQueryDto>(ListUserGuidesQuerySchema, query)
        const { UserGuide, UserGuideRole, Upload } = DB_PRIMARY
        const where: WhereOptions<UserGuideModel> = {}

        if (dto.search) {
            where.title = { [Op.like]: `%${dto.search}%` }
        }

        if (dto.format === USER_GUIDE.FORMAT.PDF) {
            where.PdfUploadId = { [Op.not]: null }
        } else if (dto.format === USER_GUIDE.FORMAT.VIDEO) {
            where.VideoUploadId = { [Op.not]: null }
        } else if (dto.format === USER_GUIDE.FORMAT.BOTH) {
            where.PdfUploadId = { [Op.not]: null }
            where.VideoUploadId = { [Op.not]: null }
        }

        const offset = (dto.page - 1) * dto.pageSize
        const buildVisibilityInclude = () => accessContext.isManager
            ? []
            : [
                {
                    model: UserGuideRole,
                    as: 'VisibilityMappings',
                    attributes: [],
                    where: { RoleId: accessContext.RoleId },
                    required: true,
                    duplicating: false,
                },
            ]

        // Run the lightweight count and the projected records query independently.
        const [count, rows] = await Promise.all([
            UserGuide.count({ where, include: buildVisibilityInclude() }),
            UserGuide.findAll({
                where,
                attributes: [
                    'id',
                    'title',
                    'description',
                    'PdfUploadId',
                    'VideoUploadId',
                    'createdAt',
                    'updatedAt',
                ],
                include: [
                    {
                        model: Upload,
                        as: 'PdfUpload',
                        attributes: ['id', 'objectKey', 'isPublic', 'originalName'],
                        required: false,
                    },
                    {
                        model: Upload,
                        as: 'VideoUpload',
                        attributes: ['id', 'objectKey', 'isPublic', 'originalName'],
                        required: false,
                    },
                    ...buildVisibilityInclude(),
                ],
                order: [
                    ['updatedAt', 'DESC'],
                    ['id', 'DESC'],
                ],
                offset,
                limit: dto.pageSize,
                subQuery: false,
            }),
        ])

        const visibleRolesByGuideId = accessContext.isManager
            ? await loadUserGuideVisibleRoles(rows.map((guide: UserGuideModel) => guide.id))
            : null

        return {
            count,
            records: rows.map((guide: UserGuideModel) =>
                mapUserGuideResponse(guide, visibleRolesByGuideId?.get(guide.id) || [])
            ),
            page: dto.page,
            pageSize: dto.pageSize,
            pageNum: Math.ceil(count / dto.pageSize),
        }
    }
}

export const listUserGuidesUseCase = new ListUserGuidesUseCase()
