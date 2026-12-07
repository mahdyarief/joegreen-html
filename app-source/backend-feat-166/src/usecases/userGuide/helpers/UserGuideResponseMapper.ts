import { UploadModel } from '../../../models/UploadModel'
import { UserGuideModel } from '../../../models/UserGuideModel'
import type { UserGuideVisibleRoleResult } from './UserGuideVisibleRoleLoader'

/** Public file metadata required by User Guide list and detail consumers. */
interface UserGuideFileResult {
    id: string
    objectKey: string
    isPublic: boolean
    originalName: string
    url: string
}

/** Maps a loaded upload association to the public User Guide file contract. */
const mapUpload = (upload?: UploadModel): UserGuideFileResult | null => {
    if (!upload) return null

    return {
        id: upload.id,
        objectKey: upload.objectKey,
        isPublic: upload.isPublic,
        originalName: upload.originalName,
        url: upload.url,
    }
}

/** Maps a loaded User Guide model without exposing Sequelize instances or unused upload columns. */
export const mapUserGuideResponse = (
    guide: UserGuideModel,
    visibleToRoles: UserGuideVisibleRoleResult[] = []
) => ({
    id: guide.id,
    title: guide.title,
    description: guide.description,
    PdfUpload: mapUpload(guide.PdfUpload),
    VideoUpload: mapUpload(guide.VideoUpload),
    VisibleToRoles: visibleToRoles,
    createdAt: guide.createdAt.toISOString(),
    updatedAt: guide.updatedAt?.toISOString() ?? null,
})
