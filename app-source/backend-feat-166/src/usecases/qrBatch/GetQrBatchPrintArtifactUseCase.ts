import {
    QR_BATCH_EXPORT_STATUS,
    QR_BATCH_PRINT_MODE,
    QrBatchPrintRequestModeType,
    UPLOAD,
} from '../../constants/AppConstants'
import { entityNotFound, errorHelper } from '../../helpers/ErrorHelper'
import { getStorageProvider } from '../../helpers/storage'
import { UploadModel } from '../../models/UploadModel'

/**
 * Ready-to-render bundle data for label printing.
 */
type LabelBundleArtifact = {
    bundleCode: string
    createdAt: Date
    piecesCount: number
    qrPng: Buffer
}

/**
 * Existing asynchronous export artifact.
 * Used for the default worker-generated print path.
 */
type ExistingPdfArtifact = {
    mode: typeof QR_BATCH_PRINT_MODE.EXISTING_PDF
    batchCode: string
    upload: UploadModel
}

/**
 * On-demand label PDF artifact.
 * Used only when sync mode is explicitly requested for testing/internal print.
 */
type LabelPdfArtifact = {
    mode: typeof QR_BATCH_PRINT_MODE.LABEL_PDF
    batchCode: string
    bundles: LabelBundleArtifact[]
}

export type QrBatchPrintArtifactResult = ExistingPdfArtifact | LabelPdfArtifact

/**
 * Utility to fully read a storage stream into memory.
 * This is acceptable here because sync mode is only used for explicit testing/internal print flow.
 */
function readStreamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
    return new Promise((resolve, reject) => {
        const chunks: Buffer[] = []

        stream.on('data', (chunk: Buffer | string) => {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
        })
        stream.on('end', () => resolve(Buffer.concat(chunks)))
        stream.on('error', reject)
    })
}

/**
 * Resolve the artifact that should be printed for a QR batch.
 *
 * Behavior:
 * 1. Default to the existing exported PDF artifact.
 * 2. Only build the in-memory sync label payload when mode=sync is explicitly requested.
 */
export class GetQrBatchPrintArtifactUseCase {
    async execute(id: string, mode: QrBatchPrintRequestModeType = 'artifact'): Promise<QrBatchPrintArtifactResult> {
        const { QrBatch, QrBundle, Upload } = DB_PRIMARY

        // Step 1: load batch summary plus optional existing export file.
        const batch = await QrBatch.findByPk(id, {
            attributes: ['id', 'batchCode', 'createdAt', 'totalBundles', 'exportStatus', 'ExportUploadId'],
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

        if (mode !== 'sync') {
            // Step 2A: default print path -> preserve existing export PDF behavior.
            if (
                batch.exportStatus !== QR_BATCH_EXPORT_STATUS.READY ||
                !batch.ExportUploadId ||
                !batch.ExportFile ||
                batch.ExportFile.status !== UPLOAD.STATUS.CONFIRMED
            ) {
                throw errorHelper.badRequest('QrBatchExportNotReady')
            }

            return {
                mode: QR_BATCH_PRINT_MODE.EXISTING_PDF,
                batchCode: batch.batchCode,
                upload: batch.ExportFile as UploadModel,
            }
        }

        // Step 2B: explicit sync mode -> load bundle QR files for on-demand label composition.
        const bundles = await QrBundle.findAll({
            where: { QrBatchId: id },
            attributes: ['bundleCode', 'piecesCount', 'createdAt'],
            include: [
                {
                    model: Upload,
                    as: 'File',
                    required: true,
                    attributes: ['id', 'objectKey', 'status'],
                },
            ],
            order: [['bundleCode', 'ASC']],
        })

        if (bundles.length === 0) {
            throw errorHelper.badRequest('QrBatchExportNotReady')
        }

        const invalidBundle = bundles.find(
            (bundle: any) =>
                !bundle.File ||
                bundle.File.status !== UPLOAD.STATUS.CONFIRMED ||
                !bundle.File.objectKey
        )
        if (invalidBundle) {
            throw errorHelper.badRequest('QrBatchExportNotReady')
        }

        // Step 3: read existing QR PNG files from storage into memory.
        // This intentionally reuses already-generated QR artifacts instead of regenerating them.
        const storageProvider = getStorageProvider()
        const labelBundles = await Promise.all(
            bundles.map(async (bundle: any) => {
                try {
                    const qrStream = await storageProvider.createReadStream(bundle.File.objectKey)
                    const qrPng = await readStreamToBuffer(qrStream)

                    return {
                        bundleCode: bundle.bundleCode,
                        createdAt: batch.createdAt,
                        piecesCount: bundle.piecesCount,
                        qrPng,
                    }
                } catch (_err) {
                    throw errorHelper.badRequest('QrBatchExportNotReady')
                }
            })
        )

        // Step 4: return in-memory label artifact for the controller to stream as a PDF.
        return {
            mode: QR_BATCH_PRINT_MODE.LABEL_PDF,
            batchCode: batch.batchCode,
            bundles: labelBundles,
        }
    }
}

export const getQrBatchPrintArtifactUseCase = new GetQrBatchPrintArtifactUseCase()
