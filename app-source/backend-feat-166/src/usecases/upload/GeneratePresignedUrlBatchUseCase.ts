/**
 * GeneratePresignedUrlBatchUseCase
 * Generate presigned URLs in batch (multi-context).
 */
import { v7 as uuidv7 } from 'uuid'
import pLimit from 'p-limit'
import config from '../../config/AllConfig'
import { UploadModel } from '../../models/UploadModel'
import { GeneratePresignedUrlsSchema, GeneratePresignedUrlsDto } from '../../schemas/UploadSchema'
import { validate } from '../../helpers/ZodHelper'
import { errorHelper } from '../../helpers/ErrorHelper'
import {
    getContextConfig,
    validateContentType,
    getExtensionFromMime,
    buildObjectKey,
    sanitizeFilename,
    getStorageBucket,
} from '../../helpers/UploadHelper'
import { getStorageProvider } from '../../helpers/storage'
import { UPLOAD } from '../../constants/AppConstants'

interface GeneratePresignedUrlsParams {
    accountId: string
    data: unknown
}

interface GeneratePresignedUrlsResultItem {
    clientKey: string
    id: string
    presignedUrl: string
    expiresAt: Date
}

interface GeneratePresignedUrlsResult {
    files: GeneratePresignedUrlsResultItem[]
}

// Keep provider calls controlled to avoid burst traffic in a single request.
const MAX_URL_GENERATION_CONCURRENCY = 5

/**
 * GeneratePresignedUrlBatchUseCase
 *
 * Batch flow:
 * 1. Validate payload
 * 2. Resolve and validate per-file context rules
 * 3. Persist PENDING uploads in bulk
 * 4. Generate presigned upload URLs with bounded concurrency
 */
class GeneratePresignedUrlBatchUseCase {
    /**
     * Generate upload URLs for many files in one request.
     * Supports mixed context per file and returns clientKey for FE mapping.
     */
    async execute(params: GeneratePresignedUrlsParams): Promise<GeneratePresignedUrlsResult> {
        const { accountId, data } = params
        // 1) Validate request body
        const dto = validate<GeneratePresignedUrlsDto>(GeneratePresignedUrlsSchema, data)

        // 2) Resolve context configs once per unique context to avoid repeated lookups
        const contextConfigMap = new Map<string, ReturnType<typeof getContextConfig>>()
        for (const file of dto.files) {
            if (!contextConfigMap.has(file.context)) {
                contextConfigMap.set(file.context, getContextConfig(file.context))
            }
        }

        const expiresMinutes = config.env.PRESIGNED_URL_EXPIRES_MINUTES || 15
        const expiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000)

        // 3) Per-file validation + prepare rows for bulk insert
        const prepared = dto.files.map((file) => {
            const contextConfig = contextConfigMap.get(file.context)!

            if (!validateContentType(file.context, file.contentType)) {
                throw errorHelper.badRequest('ContentTypeNotAllowed')
            }
            if (file.fileSize > contextConfig.maxSizeBytes) {
                throw errorHelper.badRequest('FileSizeTooLarge')
            }

            const id = uuidv7()
            const extension = getExtensionFromMime(file.contentType)
            const objectKey = buildObjectKey(file.context, extension, 'temp', file.entityId)

            return {
                clientKey: file.clientKey,
                uploadRow: {
                    id,
                    objectKey,
                    originalName: sanitizeFilename(file.originalName),
                    bucket: getStorageBucket(),
                    contentType: file.contentType,
                    isPublic: contextConfig.isPublic,
                    status: UPLOAD.STATUS.PENDING,
                    AccountId: accountId,
                    context: file.context,
                },
            }
        })

        // 4) Persist upload metadata in one DB write to keep query count low
        await UploadModel.bulkCreate(prepared.map((item) => item.uploadRow))

        // 5) Generate URLs with limited concurrency to avoid storage provider burst
        const storageProvider = getStorageProvider()
        const limit = pLimit(MAX_URL_GENERATION_CONCURRENCY)
        const files = await Promise.all(
            prepared.map((item) =>
                limit(async () => {
                    const contextConfig = contextConfigMap.get(item.uploadRow.context)!
                    const presignedUrl = await storageProvider.generateUploadUrl({
                        objectKey: item.uploadRow.objectKey,
                        contentType: item.uploadRow.contentType,
                        maxSizeBytes: contextConfig.maxSizeBytes,
                        expiresMinutes,
                    })

                    return {
                        clientKey: item.clientKey,
                        id: item.uploadRow.id,
                        presignedUrl,
                        expiresAt,
                    }
                })
            )
        )

        return { files }
    }
}

export const generatePresignedUrlBatchUseCase = new GeneratePresignedUrlBatchUseCase()
