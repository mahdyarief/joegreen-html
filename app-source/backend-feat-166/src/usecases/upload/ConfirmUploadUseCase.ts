/**
 * ConfirmUploadUseCase
 * Confirm upload after file is uploaded to storage
 * 
 * Supports callback pattern for use with entity creation:
 * - Validates upload (exists, PENDING, ownership, file exists)
 * - Moves file to permanent (idempotent)
 * - Wraps callback + finalize in transaction
 */
import { Transaction } from 'sequelize'
import { UploadModel } from '../../models/UploadModel'
import { ConfirmUploadSchema, ConfirmUploadDto } from '../../schemas/UploadSchema'
import { validate } from '../../helpers/ZodHelper'
import { errorHelper } from '../../helpers/ErrorHelper'
import { getStorageProvider } from '../../helpers/storage'
import { UPLOAD } from '../../constants/AppConstants'
import logger from '../../telemetry/logger'

interface ConfirmUploadParams {
    accountId?: string
    data: unknown
    expectedContext?: string
}

interface PreparedUpload {
    upload: UploadModel
    permanentKey: string
}

class ConfirmUploadUseCase {
    /**
     * Standalone confirm - just confirm the upload without additional operations
     */
    async execute(params: ConfirmUploadParams): Promise<void> {
        const { upload, permanentKey } = await this.prepare(params)
        await upload.update({
            objectKey: permanentKey,
            status: UPLOAD.STATUS.CONFIRMED,
        })
    }

    /**
     * Prepare upload for confirmation (validate + move file)
     * Call this BEFORE transaction, then pass to withTransaction or update manually
     */
    async prepare(params: ConfirmUploadParams): Promise<PreparedUpload> {
        const { accountId, data } = params
        const dto = validate<ConfirmUploadDto>(ConfirmUploadSchema, data)
        const storageProvider = getStorageProvider()

        // Find upload
        const upload = await UploadModel.findByPk(dto.uploadId)
        if (!upload) {
            throw errorHelper.notFound('UploadNotFound')
        }

        // Validate status
        if (upload.status !== UPLOAD.STATUS.PENDING) {
            throw errorHelper.badRequest('UploadNotPending')
        }

        // Validate Validation Context (if provided and upload has context)
        if (params.expectedContext && upload.context) {
            if (upload.context !== params.expectedContext) {
                logger.error('Upload context mismatch', {
                    context: 'Upload.Confirm.ContextMismatch',
                    expected: params.expectedContext,
                    actual: upload.context,
                })
                throw errorHelper.badRequest('InvalidUploadContext')
            }
        }

        // Validate ownership (optional - skip if no accountId provided)
        if (accountId && upload.AccountId !== accountId) {
            throw errorHelper.accessDenied('UploadNotOwned')
        }

        const permanentKey = upload.objectKey.replace('temp/', 'permanent/')

        // Idempotent move: check both locations in parallel
        const [tempExists, permanentExists] = await Promise.all([
            storageProvider.fileExists(upload.objectKey),
            storageProvider.fileExists(permanentKey),
        ])

        if (!tempExists && !permanentExists) {
            throw errorHelper.badRequest('FileNotUploaded')
        }

        // Move only if still in temp
        if (tempExists && !permanentExists) {
            await storageProvider.moveFile(upload.objectKey, permanentKey)
            if (upload.isPublic) {
                await storageProvider.makePublic(permanentKey)
            }
        }

        return { upload, permanentKey }
    }

    /**
     * Confirm with transaction callback
     * Use this when creating entities along with upload confirmation
     * 
     * @example
     * const result = await confirmUploadUseCase.withTransaction(
     *     { data: { uploadId }, accountId },
     *     async (upload, permanentKey, t) => {
     *         return await OrderModel.create({...}, { transaction: t })
     *     }
     * )
     */
    async withTransaction<T>(
        params: ConfirmUploadParams,
        fn: (upload: UploadModel, permanentKey: string, t: Transaction) => Promise<T>
    ): Promise<T> {
        const { upload, permanentKey } = await this.prepare(params)

        return await DB_PRIMARY.sequelize.transaction(async (t: Transaction) => {
            const result = await fn(upload, permanentKey, t)
            await upload.update(
                { objectKey: permanentKey, status: UPLOAD.STATUS.CONFIRMED },
                { transaction: t }
            )
            return result
        })
    }
}

export const confirmUploadUseCase = new ConfirmUploadUseCase()
