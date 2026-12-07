/**
 * GetSignedReadUrlUseCase
 * Get signed URL for reading private files
 */
import config from '../../config/AllConfig'
import { UploadModel } from '../../models/UploadModel'
import { UploadIdSchema, UploadIdDto } from '../../schemas/UploadSchema'
import { validate } from '../../helpers/ZodHelper'
import { errorHelper } from '../../helpers/ErrorHelper'
import { getStorageProvider } from '../../helpers/storage'
import { UPLOAD } from '../../constants/AppConstants'

interface GetSignedReadUrlParams {
    data: unknown
}

interface GetSignedReadUrlResult {
    signedUrl: string
    expiresAt: Date
}

class GetSignedReadUrlUseCase {
    async execute(params: GetSignedReadUrlParams): Promise<GetSignedReadUrlResult> {
        const dto = validate<UploadIdDto>(UploadIdSchema, params.data)

        // Find upload
        const upload = await UploadModel.findByPk(dto.uploadId)

        if (!upload) {
            throw errorHelper.notFound('UploadNotFound')
        }

        // Only CONFIRMED uploads can be read
        if (upload.status !== UPLOAD.STATUS.CONFIRMED) {
            throw errorHelper.notFound('UploadNotFound')
        }

        const expiresMinutes = config.env.PRESIGNED_URL_EXPIRES_MINUTES || 15
        const expiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000)

        // Generate signed read URL
        const storageProvider = getStorageProvider()
        const signedUrl = await storageProvider.generateSignedReadUrl({
            objectKey: upload.objectKey,
            expiresMinutes,
        })

        return {
            signedUrl,
            expiresAt,
        }
    }
}

export const getSignedReadUrlUseCase = new GetSignedReadUrlUseCase()
