import { sanitizeFilename } from '../../../helpers/UploadHelper'

/**
 * Build a safe PDF filename from an order code.
 *
 * PL-173 order codes contain slash characters, so the raw code must not be
 * used directly in Content-Disposition filenames.
 */
export function buildOrderPrintPdfFilename(orderCode: string): string {
    return sanitizeFilename(`${orderCode}.pdf`)
}
