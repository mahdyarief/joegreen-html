/**
 * ConfirmUploadBatchUseCase
 * Confirm multiple uploads after files are uploaded to storage.
 *
 * Batch flow:
 * - Validate all uploads in set-based query
 * - Move files temp -> permanent (idempotent, bounded concurrency)
 * - Finalize DB status/objectKey updates (standalone or with transaction)
 */
import { Op, Transaction } from 'sequelize'
import pLimit from 'p-limit'
import { UploadModel } from '../../models/UploadModel'
import { ConfirmUploadsSchema, ConfirmUploadsDto } from '../../schemas/UploadSchema'
import { validate } from '../../helpers/ZodHelper'
import { errorHelper } from '../../helpers/ErrorHelper'
import { getStorageProvider } from '../../helpers/storage'
import { UPLOAD } from '../../constants/AppConstants'
import logger from '../../telemetry/logger'

interface ConfirmUploadsParams {
    accountId?: string
    data: unknown
    expectedContext?: string
    /** Allows one batch to validate different upload contexts without extra queries. */
    expectedContextByUploadId?: Readonly<Partial<Record<string, string>>>
}

export interface PreparedUpload {
    upload: UploadModel
    permanentKey: string
}

const MAX_CONFIRM_PREPARE_CONCURRENCY = 5

/**
 * ConfirmUploadBatchUseCase
 *
 * Responsibilities:
 * 1) Validate and prepare many uploads (including storage move)
 * 2) Finalize many uploads in DB (with or without transaction)
 */
class ConfirmUploadBatchUseCase {
    /**
     * Prepare many uploads for confirmation (validate + move file).
     * Performs storage operations with bounded concurrency.
     *
     */
    /**
     * @param params - account/context guard and uploadIds payload
     * @returns Prepared uploads ordered by request uploadIds
     */
    async prepareMany(params: ConfirmUploadsParams): Promise<PreparedUpload[]> {
        const { accountId, data } = params
        // 1) Validate payload
        const dto = validate<ConfirmUploadsDto>(ConfirmUploadsSchema, data)

        // 2) Fetch all uploads in one set-based query
        const uploads = await UploadModel.findAll({
            where: {
                id: {
                    [Op.in]: dto.uploadIds,
                },
            },
        })

        // 3) Ensure all requested IDs exist
        const uploadById = new Map(uploads.map((upload) => [upload.id, upload]))
        if (uploadById.size !== dto.uploadIds.length) {
            throw errorHelper.notFound('UploadNotFound')
        }

        // 4) Preserve request order for deterministic response/mapping
        const orderedUploads = dto.uploadIds.map((uploadId) => uploadById.get(uploadId)!)

        // 5) Validate each upload against account/context/status rules
        for (const upload of orderedUploads) {
            // Prefer an upload-specific context and keep the existing batch-level context as fallback.
            const expectedContext = params.expectedContextByUploadId?.[upload.id] ?? params.expectedContext
            this.validateUploadForConfirm(upload, expectedContext, accountId)
        }

        // 6) Prepare storage move with bounded concurrency
        const limit = pLimit(MAX_CONFIRM_PREPARE_CONCURRENCY)
        return await Promise.all(
            orderedUploads.map((upload) => limit(async () => this.prepareStorageMove(upload)))
        )
    }

    /**
     * Confirm many uploads with transaction callback.
     *
     * Use this when confirming uploads must be atomic with entity writes.
     *
     * @param params - account/context guard and uploadIds payload
     * @param fn - callback containing caller business operations in same transaction
     */
    async withTransaction<T>(
        params: ConfirmUploadsParams,
        fn: (prepared: PreparedUpload[], t: Transaction) => Promise<T>
    ): Promise<T> {
        // Prepare outside DB transaction (contains external storage I/O)
        const prepared = await this.prepareMany(params)

        // Finalize in DB transaction together with caller business logic
        return await DB_PRIMARY.sequelize.transaction(async (t: Transaction) => {
            const result = await fn(prepared, t)
            await this.finalizeMany(prepared, t)
            return result
        })
    }

    /**
     * Validate upload state and access rules before confirmation.
     */
    private validateUploadForConfirm(
        upload: UploadModel,
        expectedContext?: string,
        accountId?: string
    ): void {
        if (upload.status !== UPLOAD.STATUS.PENDING) {
            throw errorHelper.badRequest('UploadNotPending')
        }

        if (expectedContext && upload.context !== expectedContext) {
            logger.error('Upload context mismatch', {
                context: 'Upload.Confirm.ContextMismatch',
                expected: expectedContext,
                actual: upload.context,
            })
            throw errorHelper.badRequest('InvalidUploadContext')
        }

        if (accountId && upload.AccountId !== accountId) {
            throw errorHelper.accessDenied('UploadNotOwned')
        }
    }

    /**
     * Ensure file is present in storage and moved to permanent key (idempotent).
     * Returns upload + resolved permanent key for DB finalization step.
     */
    private async prepareStorageMove(upload: UploadModel): Promise<PreparedUpload> {
        const storageProvider = getStorageProvider()
        const permanentKey = upload.objectKey.replace('temp/', 'permanent/')

        // Idempotent move strategy:
        // - if permanent exists already, skip move
        // - if only temp exists, move temp -> permanent
        // - if both missing, upload is invalid
        const [tempExists, permanentExists] = await Promise.all([
            storageProvider.fileExists(upload.objectKey),
            storageProvider.fileExists(permanentKey),
        ])

        if (!tempExists && !permanentExists) {
            throw errorHelper.badRequest('FileNotUploaded')
        }

        if (tempExists && !permanentExists) {
            await storageProvider.moveFile(upload.objectKey, permanentKey)
            if (upload.isPublic) {
                await storageProvider.makePublic(permanentKey)
            }
        }

        return { upload, permanentKey }
    }

    /**
     * Finalize many uploads in a single SQL UPDATE using CASE WHEN.
     */
    private async finalizeMany(prepared: PreparedUpload[], transaction?: Transaction): Promise<void> {
        if (prepared.length === 0) {
            return
        }

        const ids = prepared.map(({ upload }) => upload.id)
        const now = new Date()

        const caseClauses: string[] = []
        const replacements: Record<string, unknown> = {
            status: UPLOAD.STATUS.CONFIRMED,
            now,
            ids,
        }

        prepared.forEach(({ upload, permanentKey }, index) => {
            const idKey = `id_${index}`
            const objectKeyKey = `objectKey_${index}`
            caseClauses.push(`WHEN :${idKey} THEN :${objectKeyKey}`)
            replacements[idKey] = upload.id
            replacements[objectKeyKey] = permanentKey
        })

        const sql = `
            UPDATE tb_upload
            SET
                status = :status,
                objectKey = CASE id
                    ${caseClauses.join('\n                    ')}
                    ELSE objectKey
                END,
                updatedAt = :now
            WHERE id IN (:ids)
        `

        await DB_PRIMARY.sequelize.query(sql, {
            replacements,
            transaction,
        })
    }
}

export const confirmUploadBatchUseCase = new ConfirmUploadBatchUseCase()
