/**
 * RequeueQrBatchExportUseCase - Re-enqueue QR batch export job
 */
import { entityNotFound } from '../../helpers/ErrorHelper'
import QueueManager from '../../queues/QueueManager'
import {
    QUEUE_NAMES,
} from '../../config/BullMQConfig'
import { QR_BATCH_EXPORT_STATUS } from '../../constants/AppConstants'
import { buildQrBatchExportDeduplicationId } from '../../queues/QueueDeduplication'

interface RequeueQrBatchExportResult {
    id: string
    exportStatus: string
}

export class RequeueQrBatchExportUseCase {
    async execute(id: string): Promise<RequeueQrBatchExportResult> {
        const { QrBatch } = DB_PRIMARY

        // 1) Ensure batch exists
        const batch = await QrBatch.findByPk(id, {
            attributes: ['id', 'exportStatus'],
        })

        if (!batch) {
            throw entityNotFound('QrBatch')
        }

        // 2) Reset status to PENDING (for retry flow)
        await batch.update({ exportStatus: QR_BATCH_EXPORT_STATUS.PENDING })

        // 3) Enqueue export job
        await QueueManager.addJobToQueue(
            QUEUE_NAMES.QR_BATCH_EXPORT_PDF,
            { QrBatchId: id },
            {
                deduplication: {
                    id: buildQrBatchExportDeduplicationId(id),
                },
            }
        )

        return {
            id: batch.id,
            exportStatus: QR_BATCH_EXPORT_STATUS.PENDING,
        }
    }
}

export const requeueQrBatchExportUseCase = new RequeueQrBatchExportUseCase()
