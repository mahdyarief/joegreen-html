/**
 * GetQrBatchExportFileUseCase - Resolve export PDF file info for a QR batch
 */
import { entityNotFound } from '../../helpers/ErrorHelper'
import { errorHelper } from '../../helpers/ErrorHelper'
import { UploadModel } from '../../models/UploadModel'
import { QR_BATCH_EXPORT_STATUS, UPLOAD } from '../../constants/AppConstants'

interface GetQrBatchExportFileResult {
    batchCode: string
    upload: UploadModel
}

export class GetQrBatchExportFileUseCase {
    async execute(id: string): Promise<GetQrBatchExportFileResult> {
        const { QrBatch, Upload } = DB_PRIMARY

        // 1) Load batch + export file reference
        const batch = await QrBatch.findByPk(id, {
            attributes: ['batchCode', 'exportStatus', 'ExportUploadId'],
            include: [
                {
                    model: Upload,
                    as: 'ExportFile',
                    required: false,
                    attributes: ['id', 'objectKey', 'status', 'isPublic', 'originalName'],
                },
            ],
        })

        if (!batch) {
            throw entityNotFound('QrBatch')
        }

        // 2) Validate export ready + file exists
        if (
            batch.exportStatus !== QR_BATCH_EXPORT_STATUS.READY ||
            !batch.ExportUploadId ||
            !batch.ExportFile
        ) {
            throw errorHelper.badRequest('QrBatchExportNotReady')
        }

        // 3) Validate upload status
        if (batch.ExportFile.status !== UPLOAD.STATUS.CONFIRMED) {
            throw errorHelper.badRequest('QrBatchExportNotReady')
        }

        // 4) Return file info for downstream signed URL/stream
        return {
            batchCode: batch.batchCode,
            upload: batch.ExportFile as UploadModel,
        }
    }
}

export const getQrBatchExportFileUseCase = new GetQrBatchExportFileUseCase()
