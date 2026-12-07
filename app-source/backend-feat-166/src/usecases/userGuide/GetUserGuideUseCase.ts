import { entityNotFound } from '../../helpers/ErrorHelper'
import { validate } from '../../helpers/ZodHelper'
import { UserGuideIdParamDto, UserGuideIdParamSchema } from '../../schemas/UserGuideSchema'
import { mapUserGuideResponse } from './helpers/UserGuideResponseMapper'
import { UserGuideAccessContext } from './helpers/UserGuideAccessHelper'
import { loadUserGuideVisibleRoles } from './helpers/UserGuideVisibleRoleLoader'

/** Reads a single User Guide for detail or editing. */
export class GetUserGuideUseCase {
    /** Returns one scoped guide and loads all of its active visible roles without per-role queries. */
    async execute(params: unknown, accessContext: UserGuideAccessContext) {
        const { id } = validate<UserGuideIdParamDto>(UserGuideIdParamSchema, params)
        const { UserGuide, UserGuideRole, Upload } = DB_PRIMARY
        const visibilityInclude = accessContext.isManager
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

        const guide = await UserGuide.findByPk(id, {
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
                ...visibilityInclude,
            ],
            subQuery: false,
        })

        if (!guide) {
            throw entityNotFound('User Guide')
        }

        const visibleRoles = accessContext.isManager
            ? (await loadUserGuideVisibleRoles([guide.id])).get(guide.id) || []
            : []
        return mapUserGuideResponse(guide, visibleRoles)
    }
}

export const getUserGuideUseCase = new GetUserGuideUseCase()
