import PDFDocument from 'pdfkit'
import { PassThrough, Readable } from 'stream'
import { QR_LABEL_PRINT } from '../constants/AppConstants'
import { formatBusinessDateEnSg } from './TimeHelper'

/**
 * Prepared label payload for a single QR bundle.
 * The QR PNG is already loaded from storage by the use case layer.
 */
export interface QrBatchLabelItem {
    bundleCode: string
    createdAt: Date
    piecesCount: number
    qrPng: Buffer
}

/**
 * Input contract for the short-term label PDF builder.
 */
export interface BuildQrBatchLabelPdfInput {
    batchCode: string
    bundles: QrBatchLabelItem[]
}

export type DisplayItemCode = {
    itemCodeLine1: string
    itemCodeLine2: string
    /**
     * Whether the split was derived rather than guessed.
     *
     * `false` means the code did not match the panel grammar and the whole string
     * was dropped on row 1. Never an error — accessory codes legitimately land
     * here — but it also fires when the grammar drifts, which is how the missing
     * wire tails stayed invisible for so long.
     */
    trusted: boolean
}

/**
 * Split the full bundle code into two rows for label display.
 * For panel codes, the second row keeps the length, wire tail, and bundle sequence together.
 *
 * Exported so the split itself can be covered by tests; the layout helpers were
 * tested but this function was not, which is why the wire tail gap shipped.
 */
export function splitLabelItemCode(bundleCode: string): DisplayItemCode {
    const match = bundleCode.match(QR_LABEL_PRINT.DISPLAY_BUNDLE_CODE_PATTERN)
    if (!match) {
        return {
            itemCodeLine1: bundleCode,
            itemCodeLine2: '',
            trusted: false,
        }
    }

    return {
        itemCodeLine1: match[1],
        itemCodeLine2: `${match[2]}${match[3] || ''}`,
        trusted: match[1].length === QR_LABEL_PRINT.DISPLAY_HEAD_LENGTH,
    }
}

/**
 * Convert millimeters to PDF points.
 * PDFKit page sizing uses points, while the printer requirement is in mm.
 */
const mmToPt = (mm: number) => (mm * 72) / 25.4

type QrLabelLayoutInput = {
    pageWidth: number
    contentHeight: number
    margin: number
}

export type QrLabelLayout = {
    gap: number
    qrSize: number
    qrX: number
    qrY: number
    textX: number
    textWidth: number
}

export function calculateQrLabelLayout(input: QrLabelLayoutInput): QrLabelLayout {
    const gap = mmToPt(QR_LABEL_PRINT.LAYOUT.GAP_MM)
    const qrSize = Math.min(mmToPt(QR_LABEL_PRINT.LAYOUT.QR_SIZE_MM), input.contentHeight)
    const qrX = input.pageWidth - input.margin - qrSize
    const qrY = input.margin + (input.contentHeight - qrSize) / 2
    const textX = input.margin
    const textWidth = qrX - gap - textX

    return {
        gap,
        qrSize,
        qrX,
        qrY,
        textX,
        textWidth,
    }
}

/**
 * Builds a print-ready PDF for 40x20mm QR bundle labels.
 * Label layout:
 * - 1 bundle = 1 page
 * - details on the left, QR on the right
 *
 * Design goals for this helper:
 * - keep the physical page size accurate for label printing
 * - prioritize QR scanability over dense text
 * - keep layout logic isolated from controller/use case code
 */
export function buildQrBatchLabelPdfStream(
    input: BuildQrBatchLabelPdfInput
): Readable {
    // Fixed physical label size required by the demo printer.
    const labelWidth = mmToPt(QR_LABEL_PRINT.LABEL_SIZE_MM.WIDTH)
    const labelHeight = mmToPt(QR_LABEL_PRINT.LABEL_SIZE_MM.HEIGHT)
    const margin = mmToPt(QR_LABEL_PRINT.LABEL_SIZE_MM.MARGIN)

    const doc = new PDFDocument({
        size: [labelWidth, labelHeight],
        margins: {
            top: margin,
            right: margin,
            bottom: margin,
            left: margin,
        },
        autoFirstPage: false,
        compress: true,
    })

    const stream = new PassThrough()
    doc.pipe(stream)

    for (const bundle of input.bundles) {
        // 1 bundle = 1 page to keep the browser/PDF viewer print flow simple.
        doc.addPage()

        const pageWidth = doc.page.width
        const pageHeight = doc.page.height
        const contentHeight = pageHeight - margin * 2

        // Text occupies the left block and QR sits in the right block.
        const { qrSize, qrX, qrY, textX, textWidth } = calculateQrLabelLayout({
            pageWidth,
            contentHeight,
            margin,
        })
        const itemCodeFontSize = QR_LABEL_PRINT.LAYOUT.ITEM_CODE_FONT_SIZE
        const dateFontSize = QR_LABEL_PRINT.LAYOUT.DATE_FONT_SIZE
        const pcsFontSize = QR_LABEL_PRINT.LAYOUT.PCS_FONT_SIZE
        const displayCode = splitLabelItemCode(bundle.bundleCode)
        if (!displayCode.trusted) {
            // The label still prints, just on a single row. Logged because it
            // signals either a non-panel code (fine) or grammar drift (not fine).
            console.warn(`[qr-label] item code split fell back to one line: ${bundle.bundleCode}`)
        }
        const printedDate = formatBusinessDateEnSg(bundle.createdAt)

        // Step 1: render QR first so it gets maximum usable area.
        doc.image(bundle.qrPng, qrX, qrY, {
            width: qrSize,
            height: qrSize,
            fit: [qrSize, qrSize],
            align: 'center',
            valign: 'center',
        })

        // Step 2: render compact identifier text.
        // Keep text compact to preserve scanability on the small label area.
        doc.font('Helvetica-Bold')
            .fontSize(itemCodeFontSize)
            .text(displayCode.itemCodeLine1, textX, margin + mmToPt(QR_LABEL_PRINT.LAYOUT.ITEM_CODE_LINE_1_TOP_MM), {
                width: textWidth,
                align: 'left',
                ellipsis: true,
                lineBreak: true,
                height: mmToPt(QR_LABEL_PRINT.LAYOUT.ITEM_CODE_HEIGHT_MM),
            })

        doc.font('Helvetica-Bold')
            .fontSize(itemCodeFontSize)
            .text(displayCode.itemCodeLine2, textX, margin + mmToPt(QR_LABEL_PRINT.LAYOUT.ITEM_CODE_LINE_2_TOP_MM), {
                width: textWidth,
                align: 'left',
                ellipsis: true,
                lineBreak: true,
                height: mmToPt(QR_LABEL_PRINT.LAYOUT.ITEM_CODE_HEIGHT_MM),
            })

        doc.font('Helvetica')
            .fontSize(dateFontSize)
            .text(printedDate, textX, margin + mmToPt(QR_LABEL_PRINT.LAYOUT.DATE_TOP_MM), {
                width: textWidth,
                align: 'left',
            })

        // Step 3: render the minimum operational quantity text.
        doc.font('Helvetica')
            .fontSize(pcsFontSize)
            .text(`PCS : ${bundle.piecesCount}`, textX, margin + mmToPt(QR_LABEL_PRINT.LAYOUT.PCS_TOP_MM), {
                width: textWidth,
                align: 'left',
            })
    }

    // Finalize the PDF stream after all labels have been added.
    doc.end()
    return stream
}
