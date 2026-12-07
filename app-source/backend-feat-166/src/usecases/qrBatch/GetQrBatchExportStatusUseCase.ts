/**
 * GetQrBatchExportStatusUseCase - Get export status for a QR batch
 */
import { entityNotFound } from '../../helpers/ErrorHelper'
import { QrBatchExportStatusType } from '../../constants/AppConstants'

interface GetQrBatchExportStatusResult {
    exportStatus: QrBatchExportStatusType
    ExportUploadId: string | null
}

export class GetQrBatchExportStatusUseCase {
    async execute(id: string): Promise<GetQrBatchExportStatusResult> {
        const { QrBatch } = DB_PRIMARY

        const batch = await QrBatch.findByPk(id, {
            attributes: ['exportStatus', 'ExportUploadId'],
        })

        if (!batch) {
            throw entityNotFound('QrBatch')
        }

        return {
            exportStatus: batch.exportStatus,
            ExportUploadId: batch.ExportUploadId ?? null,
        }
    }
}

export const getQrBatchExportStatusUseCase = new GetQrBatchExportStatusUseCase()
