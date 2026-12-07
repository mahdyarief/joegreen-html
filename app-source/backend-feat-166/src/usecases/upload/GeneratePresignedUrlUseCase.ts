/**
 * GeneratePresignedUrlUseCase
 * Generate presigned URL for file upload
 * 
 */
import { v7 as uuidv7 } from 'uuid'
import config from '../../config/AllConfig'
import { UploadModel } from '../../models/UploadModel'
import { GeneratePresignedUrlSchema, GeneratePresignedUrlDto } from '../../schemas/UploadSchema'
import { validate } from '../../helpers/ZodHelper'
import { errorHelper } from '../../helpers/ErrorHelper'
import {
    getContextConfig,
    validateContentType,
    getExtensionFromMime,
    buildObjectKey,
    sanitizeFilename,
    getStorageBucket
} from '../../helpers/UploadHelper'
import { getStorageProvider } from '../../helpers/storage'
import { UPLOAD } from '../../constants/AppConstants'

interface GeneratePresignedUrlParams {
    accountId: string
    data: unknown
}

interface GeneratePresignedUrlResult {
    id: string
    presignedUrl: string
    expiresAt: Date
}

class GeneratePresignedUrlUseCase {
    async execute(params: GeneratePresignedUrlParams): Promise<GeneratePresignedUrlResult> {
        const { accountId, data } = params
        const dto = validate<GeneratePresignedUrlDto>(GeneratePresignedUrlSchema, data)

        // Layer 1: Validate context
        const contextConfig = getContextConfig(dto.context)

        // Layer 1: Validate content type
        if (!validateContentType(dto.context, dto.contentType)) {
            throw errorHelper.badRequest('ContentTypeNotAllowed')
        }

        // Layer 1: Validate file size
        if (dto.fileSize > contextConfig.maxSizeBytes) {
            throw errorHelper.badRequest('FileSizeTooLarge')
        }

        // Prepare data
        const id = uuidv7()
        const extension = getExtensionFromMime(dto.contentType)
        const objectKey = buildObjectKey(dto.context, extension, 'temp', dto.entityId)
        const sanitizedName = sanitizeFilename(dto.originalName)
        const expiresMinutes = config.env.PRESIGNED_URL_EXPIRES_MINUTES || 15
        const expiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000)

        // Create upload record
        await UploadModel.create({
            id,
            objectKey,
            originalName: sanitizedName,
            bucket: getStorageBucket(),
            contentType: dto.contentType,
            isPublic: contextConfig.isPublic,
            status: UPLOAD.STATUS.PENDING,
            AccountId: accountId,
            context: dto.context,
        })

        // Generate presigned URL
        const storageProvider = getStorageProvider()
        const presignedUrl = await storageProvider.generateUploadUrl({
            objectKey,
            contentType: dto.contentType,
            maxSizeBytes: contextConfig.maxSizeBytes,
            expiresMinutes,
        })

        return {
            id,
            presignedUrl,
            expiresAt,
        }
    }
}

export const generatePresignedUrlUseCase = new GeneratePresignedUrlUseCase()
