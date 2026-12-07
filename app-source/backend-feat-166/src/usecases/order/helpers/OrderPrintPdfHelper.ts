import fs from 'fs'
import path from 'path'
import PDFDocument from 'pdfkit'
import { PassThrough, Readable } from 'stream'

type KeyValueRow = {
    label: string
    value: string
}

type PanelRow = {
    no: string
    itemName: string
    itemCode: string
    description: string
    quantity: string
    weightKg: string
}

type AccessoryRow = {
    no: string
    itemName: string
    itemCode: string
    description: string
    quantity: string
    weightKg: string
}

export interface BuildOrderPrintPdfInput {
    orderCode: string
    companyDetailLeft: KeyValueRow[]
    companyDetailRight: KeyValueRow[]
    shippingDetailLeft: KeyValueRow[]
    shippingDetailRight: KeyValueRow[]
    orderDetailLeft: KeyValueRow[]
    orderDetailRight: KeyValueRow[]
    panelItems: PanelRow[]
    accessoryItems: AccessoryRow[]
    totalWeight: string
    footerRows: KeyValueRow[]
}

type ColumnConfig = {
    key: string
    label: string
    width: number
    align?: 'left' | 'center' | 'right'
    color?: string
}

type TableRow = Record<string, string>

const COLORS = {
    green: '#3ab049',
    greenDark: '#3ab049',
    text: '#27273e',
    muted: '#898989',
    border: '#ebebeb',
    zebra: '#fafafa',
    softGreen: '#e8f4e9',
    white: '#ffffff',
} as const

const PAGE = {
    marginX: 16,
    firstPageTop: 68.57,
    pageTop: 16,
    bottom: 36,
    bannerHeight: 60.57,
} as const

const SECTION = {
    titleHeight: 15,
    // Figma rhythm keeps section titles close to their content.
    titleGap: 2,
    // The next section title sits with more breathing room after the last row.
    sectionGap: 6,
} as const

const TOP_LAYOUT = {
    leftX: PAGE.marginX,
    rightX: PAGE.marginX + 304,
    blockWidth: 259,
    labelWidth: 120,
    colonWidth: 8,
    sectionStackGap: 4,
} as const

const TABLE = {
    headerHeight: 16,
    minRowHeight: 16,
    rowPaddingY: 2,
    cellGap: 3,
    outerPaddingX: 4,
    sectionGap: 6,
} as const

const ASSET_PATHS = {
    logo: path.resolve(__dirname, '../../../../public/email-assets/joe-green-logo-white.png'),
    truck: path.resolve(__dirname, '../../../../public/email-assets/truck.png'),
    totalIcon: path.resolve(__dirname, '../../../../public/email-assets/icon/icon_total.png'),
    dmSansRegular: path.resolve(__dirname, '../../../../public/fonts/dm-sans/DMSans-Regular.ttf'),
    dmSansMedium: path.resolve(__dirname, '../../../../public/fonts/dm-sans/DMSans-Medium.ttf'),
    dmSansSemiBold: path.resolve(__dirname, '../../../../public/fonts/dm-sans/DMSans-SemiBold.ttf'),
    dmSansBold: path.resolve(__dirname, '../../../../public/fonts/dm-sans/DMSans-Bold.ttf'),
    dmSansExtraBold: path.resolve(__dirname, '../../../../public/fonts/dm-sans/DMSans-ExtraBold.ttf'),
} as const

const FONT_NAMES = {
    regular: 'OrderPrint-DMSans-Regular',
    medium: 'OrderPrint-DMSans-Medium',
    semiBold: 'OrderPrint-DMSans-SemiBold',
    bold: 'OrderPrint-DMSans-Bold',
    extraBold: 'OrderPrint-DMSans-ExtraBold',
} as const

type FontVariant = keyof typeof FONT_NAMES

const BUILTIN_FONT_FALLBACK = {
    regular: 'Helvetica',
    medium: 'Helvetica',
    semiBold: 'Helvetica-Bold',
    bold: 'Helvetica-Bold',
    extraBold: 'Helvetica-Bold',
} as const

/**
 * Check whether an optional print asset exists on disk.
 */
function assetExists(filePath: string): boolean {
    return fs.existsSync(filePath)
}

/**
 * Register bundled DM Sans fonts when present so PDF output can match Figma
 * more closely without relying on OS-level font installation.
 */
function registerFonts(doc: PDFKit.PDFDocument) {
    const fontPaths: Record<FontVariant, string> = {
        regular: ASSET_PATHS.dmSansRegular,
        medium: ASSET_PATHS.dmSansMedium,
        semiBold: ASSET_PATHS.dmSansSemiBold,
        bold: ASSET_PATHS.dmSansBold,
        extraBold: ASSET_PATHS.dmSansExtraBold,
    }

    const availableFonts = new Set<FontVariant>()

        ; (Object.keys(fontPaths) as FontVariant[]).forEach((variant) => {
            const filePath = fontPaths[variant]
            if (assetExists(filePath)) {
                doc.registerFont(FONT_NAMES[variant], filePath)
                availableFonts.add(variant)
            }
        })

        ; (doc as any)._orderPrintFonts = availableFonts
}

/**
 * Resolve the best available font for the requested weight, falling back to
 * built-in PDF fonts if the bundled DM Sans files are unavailable.
 */
function resolveFont(doc: PDFKit.PDFDocument, variant: FontVariant) {
    const availableFonts = ((doc as any)._orderPrintFonts as Set<FontVariant> | undefined) ?? new Set()
    if (availableFonts.has(variant)) {
        return FONT_NAMES[variant]
    }

    return BUILTIN_FONT_FALLBACK[variant]
}

function setFont(doc: PDFKit.PDFDocument, variant: FontVariant, size: number) {
    doc.font(resolveFont(doc, variant)).fontSize(size)
}

/**
 * Create the base PDF document configured for A4 portrait streaming.
 */
function createDocument() {
    const doc = new PDFDocument({
        size: 'A4',
        margins: {
            top: PAGE.pageTop,
            right: PAGE.marginX,
            bottom: PAGE.bottom,
            left: PAGE.marginX,
        },
        autoFirstPage: false,
        compress: true,
    })

    registerFonts(doc)
    return doc
}

/**
 * Resolve the available content width inside the page margins.
 */
function getContentWidth(doc: PDFKit.PDFDocument) {
    return doc.page.width - PAGE.marginX * 2
}

/**
 * Resolve the last printable Y coordinate before bottom margin.
 */
function getPrintableBottom(doc: PDFKit.PDFDocument) {
    return doc.page.height - PAGE.bottom
}

/**
 * Reset the manual layout cursor for the current page context.
 */
function resetCursor(doc: PDFKit.PDFDocument, firstPage: boolean) {
    ; (doc as any)._orderPrintCursorY = firstPage ? PAGE.firstPageTop : PAGE.pageTop
}

/**
 * Read the current manual layout cursor.
 */
function getCursorY(doc: PDFKit.PDFDocument) {
    return (doc as any)._orderPrintCursorY ?? PAGE.firstPageTop
}

/**
 * Persist the current manual layout cursor.
 */
function setCursorY(doc: PDFKit.PDFDocument, value: number) {
    ; (doc as any)._orderPrintCursorY = value
}

/**
 * Add a new page and reinitialize cursor rules for first or subsequent pages.
 */
function addPage(doc: PDFKit.PDFDocument, firstPage = false) {
    doc.addPage()
    resetCursor(doc, firstPage)
}

/**
 * Start a new page when the next block would overflow the printable area.
 */
function ensureSpace(doc: PDFKit.PDFDocument, requiredHeight: number) {
    if (getCursorY(doc) + requiredHeight > getPrintableBottom(doc)) {
        addPage(doc)
    }
}

function safeImage(
    doc: PDFKit.PDFDocument,
    imagePath: string,
    x: number,
    y: number,
    options: PDFKit.Mixins.ImageOption
) {
    // Missing assets should not break PDF generation in non-local environments.
    if (assetExists(imagePath)) {
        doc.image(imagePath, x, y, options)
    }
}

/**
 * Measure text height for the current font settings.
 */
function getTextHeight(
    doc: PDFKit.PDFDocument,
    text: string,
    width: number,
    align: 'left' | 'center' | 'right' = 'left'
) {
    return doc.heightOfString(text, { width, align })
}

/**
 * Draw text vertically centered inside a fixed-height row box.
 */
function drawCenteredText(
    doc: PDFKit.PDFDocument,
    params: {
        text: string
        x: number
        y: number
        width: number
        rowHeight: number
        align?: 'left' | 'center' | 'right'
    }
) {
    const { text, x, y, width, rowHeight, align = 'left' } = params
    const textHeight = getTextHeight(doc, text, width, align)
    const textY = y + Math.max(0, (rowHeight - textHeight) / 2)
    doc.text(text, x, textY, { width, align })
}

/**
 * Draw the green purchase-order banner shown only on page one.
 */
function drawFirstPageBanner(doc: PDFKit.PDFDocument) {
    const pageWidth = doc.page.width
    const radius = 8

    doc
        .save()
        .roundedRect(0, 0, pageWidth, PAGE.bannerHeight, radius)
        .fill(COLORS.green)
        .restore()

    // Square off the lower corners to match the reference print header more closely.
    doc
        .save()
        .rect(0, PAGE.bannerHeight - radius, radius, radius)
        .fill(COLORS.green)
        .rect(pageWidth - radius, PAGE.bannerHeight - radius, radius, radius)
        .fill(COLORS.green)
        .restore()

    safeImage(doc, ASSET_PATHS.logo, 20, 12, {
        fit: [56.55, 23.25],
    })

    doc
        .fillColor(COLORS.white)
    setFont(doc, 'extraBold', 8.3)
    drawCenteredText(doc, {
        text: 'Customer Purchase Order',
        x: 20,
        y: 38.57,
        width: 243.32,
        rowHeight: 13.29,
    })

    safeImage(doc, ASSET_PATHS.truck, 478, 16, {
        fit: [96.41, 52.11],
    })

    // Mask any part of the truck illustration that extends below the green
    // header so it appears tucked behind the white content area.
    doc
        .save()
        .rect(0, PAGE.bannerHeight, pageWidth, 24)
        .fill(COLORS.white)
        .restore()
}

/**
 * Draw a section title and advance the manual cursor.
 */
function drawSectionTitle(doc: PDFKit.PDFDocument, title: string) {
    const y = getCursorY(doc)
    const rowHeight = SECTION.titleHeight

    doc
        .fillColor(COLORS.text)
    setFont(doc, 'bold', 10.5)
    drawCenteredText(doc, {
        text: title,
        x: PAGE.marginX,
        y,
        width: getContentWidth(doc),
        rowHeight,
    })

    setCursorY(doc, y + rowHeight + SECTION.titleGap)
}

/**
 * Draw a left-aligned title inside a fixed-width summary block.
 */
function drawBlockTitle(
    doc: PDFKit.PDFDocument,
    params: {
        title: string
        x: number
        y: number
        width: number
    }
) {
    const { title, x, y, width } = params

    doc
        .fillColor(COLORS.text)
    setFont(doc, 'bold', 10.5)
    drawCenteredText(doc, {
        text: title,
        x,
        y,
        width,
        rowHeight: SECTION.titleHeight,
        align: 'left',
    })
}

/**
 * Resolve the usable value width for one summary block row after reserving
 * the fixed label and colon columns defined by the Figma layout.
 */
function getSingleColumnValueWidth() {
    return TOP_LAYOUT.blockWidth - TOP_LAYOUT.labelWidth - TOP_LAYOUT.colonWidth
}

/**
 * Measure the dynamic row height for a single summary row in the latest top
 * layout, allowing long labels or values to wrap safely.
 */
function getSingleColumnRowHeight(doc: PDFKit.PDFDocument, row?: KeyValueRow) {
    if (!row) return 13

    const valueWidth = getSingleColumnValueWidth()

    doc.fillColor(COLORS.muted)
    setFont(doc, 'semiBold', 8)
    const labelHeight = getTextHeight(doc, row.label.toUpperCase(), TOP_LAYOUT.labelWidth)

    doc.fillColor(COLORS.text)
    setFont(doc, 'semiBold', 8)
    const valueHeight = getTextHeight(doc, row.value.toUpperCase(), valueWidth)

    return Math.max(13, labelHeight, valueHeight)
}

/**
 * Measure the total block height for a summary section, including its title,
 * title gap, and every wrapped key/value row.
 */
function getSingleColumnSectionHeight(doc: PDFKit.PDFDocument, rows: KeyValueRow[]) {
    return (
        SECTION.titleHeight +
        SECTION.titleGap +
        rows.reduce((sum, row) => sum + getSingleColumnRowHeight(doc, row), 0)
    )
}

/**
 * Draw a single summary block that matches the latest Figma structure:
 * one vertical list with label width 120 and value starting after that.
 */
function drawSingleColumnSection(
    doc: PDFKit.PDFDocument,
    params: {
        title: string
        rows: KeyValueRow[]
        x: number
        y: number
        width: number
    }
) {
    const { title, rows, x, y, width } = params
    const valueWidth = getSingleColumnValueWidth()
    const valueX = x + TOP_LAYOUT.labelWidth

    drawBlockTitle(doc, { title, x, y, width })

    let currentY = y + SECTION.titleHeight + SECTION.titleGap

    rows.forEach((row) => {
        const rowHeight = getSingleColumnRowHeight(doc, row)

        doc.fillColor(COLORS.muted)
        setFont(doc, 'semiBold', 8)
        doc.text(row.label.toUpperCase(), x, currentY, {
            width: TOP_LAYOUT.labelWidth,
        })

        doc.fillColor(COLORS.text)
        setFont(doc, 'semiBold', 8)
        doc.text(':', valueX, currentY, {
            width: TOP_LAYOUT.colonWidth,
        })
        doc.text(row.value.toUpperCase(), valueX + TOP_LAYOUT.colonWidth, currentY, {
            width: valueWidth,
        })

        currentY += rowHeight
    })

    return currentY
}

/**
 * Draw the top summary layout following the latest Figma structure:
 * - left column: Company Detail stacked above Shipping Detail
 * - right column: Order Detail
 * The layout still uses dynamic text height so long content remains safer
 * than a fully hardcoded render.
 */
function drawTopSections(doc: PDFKit.PDFDocument, input: BuildOrderPrintPdfInput) {
    const companyRows = [...input.companyDetailLeft, ...input.companyDetailRight]
    const shippingRows = [...input.shippingDetailLeft, ...input.shippingDetailRight]
    const orderRows = [...input.orderDetailLeft, ...input.orderDetailRight]

    const companyHeight = getSingleColumnSectionHeight(doc, companyRows)
    const shippingHeight = getSingleColumnSectionHeight(doc, shippingRows)
    const orderHeight = getSingleColumnSectionHeight(doc, orderRows)
    const requiredHeight = Math.max(
        companyHeight + TOP_LAYOUT.sectionStackGap + shippingHeight,
        orderHeight
    )

    ensureSpace(doc, requiredHeight + SECTION.sectionGap)

    const startY = getCursorY(doc)
    const companyEndY = drawSingleColumnSection(doc, {
        title: 'Company Detail',
        rows: companyRows,
        x: TOP_LAYOUT.leftX,
        y: startY,
        width: TOP_LAYOUT.blockWidth,
    })

    const shippingEndY = drawSingleColumnSection(doc, {
        title: 'Shipping Detail',
        rows: shippingRows,
        x: TOP_LAYOUT.leftX,
        y: companyEndY + TOP_LAYOUT.sectionStackGap,
        width: TOP_LAYOUT.blockWidth,
    })

    const orderEndY = drawSingleColumnSection(doc, {
        title: 'Order Detail',
        rows: orderRows,
        x: TOP_LAYOUT.rightX,
        y: startY,
        width: TOP_LAYOUT.blockWidth,
    })

    setCursorY(doc, Math.max(shippingEndY, orderEndY) + SECTION.sectionGap)
}

/**
 * Draw the shared rounded green header used by item tables.
 */
function drawTableHeader(
    doc: PDFKit.PDFDocument,
    y: number,
    columns: ColumnConfig[]
) {
    const tableWidth = getContentWidth(doc)
    let x = PAGE.marginX + TABLE.outerPaddingX

    doc
        .save()
        .roundedRect(PAGE.marginX, y, tableWidth, TABLE.headerHeight, 4)
        .lineWidth(1)
        .fillAndStroke(COLORS.green, COLORS.border)
        .restore()

    columns.forEach((column) => {
        doc
            .fillColor(COLORS.white)
        setFont(doc, 'semiBold', 8)
        drawCenteredText(doc, {
            text: column.label,
            x,
            y,
            width: column.width,
            rowHeight: TABLE.headerHeight,
            align: column.align || 'left',
        })

        x += column.width + TABLE.cellGap
    })
}

/**
 * Measure the row height required to render all table cells cleanly.
 */
function getTableRowHeight(
    doc: PDFKit.PDFDocument,
    row: TableRow,
    columns: ColumnConfig[]
) {
    const heights = columns.map((column) =>
        doc.heightOfString(row[column.key] || '-', {
            width: column.width,
            align: column.align || 'left',
        })
    )

    return Math.max(TABLE.minRowHeight, Math.max(...heights) + TABLE.rowPaddingY * 2)
}

/**
 * Draw table rows with zebra striping and row-level page safety.
 */
function drawTableRows(
    doc: PDFKit.PDFDocument,
    rows: TableRow[],
    columns: ColumnConfig[]
) {
    rows.forEach((row, index) => {
        const rowHeight = getTableRowHeight(doc, row, columns)
        // Rows are moved as a whole to the next page to avoid split content
        // because PM asked for non-repeating table headers on following pages.
        ensureSpace(doc, rowHeight)

        const y = getCursorY(doc)
        const rowWidth = getContentWidth(doc)

        if (index % 2 === 0) {
            doc
                .save()
                .rect(PAGE.marginX, y, rowWidth, rowHeight)
                .fill(COLORS.zebra)
                .restore()
        }

        let x = PAGE.marginX + TABLE.outerPaddingX

        columns.forEach((column) => {
            doc
                .fillColor(column.color || COLORS.text)
            setFont(doc, column.color ? 'medium' : 'regular', 8)
            drawCenteredText(doc, {
                text: row[column.key] || '-',
                x,
                y,
                width: column.width,
                rowHeight,
                align: column.align || 'left',
            })

            x += column.width + TABLE.cellGap
        })

        setCursorY(doc, y + rowHeight)
    })
}

/**
 * Draw a complete item table section including title, header, and rows.
 */
function drawTableSection(
    doc: PDFKit.PDFDocument,
    params: {
        title: string
        rows: TableRow[]
        columns: ColumnConfig[]
    }
) {
    const { title, rows, columns } = params
    if (rows.length === 0) return

    // Reserve enough room for the section title, header, and first row so the
    // section never starts with an orphaned title at the bottom of a page.
    const firstRowHeight = getTableRowHeight(doc, rows[0], columns)
    ensureSpace(
        doc,
        SECTION.titleHeight + SECTION.titleGap + TABLE.headerHeight + firstRowHeight + TABLE.sectionGap
    )

    drawSectionTitle(doc, title)

    const headerY = getCursorY(doc)
    drawTableHeader(doc, headerY, columns)
    setCursorY(doc, headerY + TABLE.headerHeight)

    drawTableRows(doc, rows, columns)
    setCursorY(doc, getCursorY(doc) + TABLE.sectionGap)
}

/**
 * Draw the highlighted total-weight summary card.
 */
function drawTotalWeightCard(doc: PDFKit.PDFDocument, totalWeight: string) {
    ensureSpace(doc, 38)
    const y = getCursorY(doc)
    const cardWidth = getContentWidth(doc)
    const valueWidth = 127

    doc
        .save()
        .roundedRect(PAGE.marginX, y, cardWidth, 32, 4)
        .fillAndStroke(COLORS.white, COLORS.border)
        .restore()

    safeImage(doc, ASSET_PATHS.totalIcon, PAGE.marginX + 16, y + 6, {
        fit: [20, 20],
    })

    doc
        .fillColor(COLORS.text)
    setFont(doc, 'semiBold', 10)
    drawCenteredText(doc, {
        text: 'TOTAL WEIGHT',
        x: PAGE.marginX + 48,
        y,
        width: 140,
        rowHeight: 32,
    })

    doc
    setFont(doc, 'bold', 10)
    drawCenteredText(doc, {
        text: totalWeight,
        x: PAGE.marginX + cardWidth - valueWidth - 14,
        y,
        width: valueWidth,
        rowHeight: 32,
        align: 'right',
    })

    setCursorY(doc, y + 38)
}

/**
 * Draw the footer metadata block shown at the bottom of the document flow.
 */
function drawFooterRows(doc: PDFKit.PDFDocument, rows: KeyValueRow[]) {
    const topGap = 8
    const bottomGap = 8
    const labelWidth = TOP_LAYOUT.labelWidth
    const valueX = PAGE.marginX + TOP_LAYOUT.labelWidth
    const valueWidth = TOP_LAYOUT.blockWidth - TOP_LAYOUT.labelWidth
    const colonWidth = TOP_LAYOUT.colonWidth
    const valueTextWidth = valueWidth - colonWidth

    const getFooterRowHeight = (row: KeyValueRow) => {
        doc.fillColor(COLORS.muted)
        setFont(doc, 'semiBold', 8)
        const labelHeight = getTextHeight(doc, row.label.toUpperCase(), labelWidth)

        doc.fillColor(COLORS.text)
        setFont(doc, 'semiBold', 8)
        const valueHeight = getTextHeight(doc, row.value.toUpperCase(), valueTextWidth)

        return Math.max(13, labelHeight, valueHeight)
    }

    const drawFooterDivider = (y: number) => {
        doc
            .save()
            .moveTo(PAGE.marginX, y)
            .lineTo(doc.page.width - PAGE.marginX, y)
            .lineWidth(1)
            .strokeColor(COLORS.border)
            .stroke()
            .restore()
    }

    const firstRowHeight = rows.length > 0 ? getFooterRowHeight(rows[0]) : 0
    const minimumBlockHeight = 12 + topGap + firstRowHeight + bottomGap
    ensureSpace(doc, minimumBlockHeight)

    const startY = getCursorY(doc)

    drawFooterDivider(startY)

    let currentY = startY + topGap

    rows.forEach((row) => {
        const rowHeight = getFooterRowHeight(row)

        if (currentY + rowHeight > getPrintableBottom(doc)) {
            addPage(doc)
            const nextPageStartY = getCursorY(doc)
            drawFooterDivider(nextPageStartY)
            currentY = nextPageStartY + topGap
        }

        doc
            .fillColor(COLORS.muted)
        setFont(doc, 'semiBold', 8)
        doc.text(row.label.toUpperCase(), PAGE.marginX, currentY, {
            width: labelWidth,
        })

        doc
            .fillColor(COLORS.text)
        setFont(doc, 'semiBold', 8)
        doc.text(':', valueX, currentY, {
            width: colonWidth,
        })
        doc.text(row.value.toUpperCase(), valueX + colonWidth, currentY, {
            width: valueTextWidth,
        })

        currentY += rowHeight
    })

    setCursorY(doc, currentY + bottomGap)
}

function normalizeTableRows<T extends TableRow>(rows: T[], columns: ColumnConfig[]): T[] {
    return rows.map((row) => {
        const normalized: TableRow = { ...row }
        for (const column of columns) {
            normalized[column.key] = normalized[column.key] || '-'
        }
        return normalized as T
    })
}

/**
 * Render the final order print PDF using display-ready input values.
 * Data fetching, formatting, and permission concerns belong in the use case.
 */
export function buildOrderPrintPdfStream(input: BuildOrderPrintPdfInput): Readable {
    const doc = createDocument()
    const stream = new PassThrough()

    doc.pipe(stream)

    addPage(doc, true)
    drawFirstPageBanner(doc)

    drawTopSections(doc, input)

    drawTableSection(doc, {
        title: 'Panel List',
        rows: normalizeTableRows(input.panelItems, [
            { key: 'no', label: '#', width: 20, align: 'center' },
            { key: 'itemName', label: 'ITEM NAME', width: 172 },
            { key: 'itemCode', label: 'ITEM CODE', width: 110 },
            { key: 'description', label: 'DESCRIPTION', width: 120 },
            { key: 'quantity', label: 'QUANTITY', width: 62, align: 'center' },
            { key: 'weightKg', label: 'WEIGHT(KG)', width: 56 },
        ]),
        columns: [
            { key: 'no', label: '#', width: 20, align: 'center' },
            { key: 'itemName', label: 'ITEM NAME', width: 172 },
            { key: 'itemCode', label: 'ITEM CODE', width: 110, color: COLORS.greenDark },
            { key: 'description', label: 'DESCRIPTION', width: 120 },
            { key: 'quantity', label: 'QUANTITY', width: 62, align: 'center' },
            { key: 'weightKg', label: 'WEIGHT(KG)', width: 56, align: 'left' },
        ],
    })

    drawTableSection(doc, {
        title: 'Accessories List',
        rows: normalizeTableRows(input.accessoryItems, [
            { key: 'no', label: '#', width: 20, align: 'center' },
            { key: 'itemName', label: 'ITEM NAME', width: 172 },
            { key: 'itemCode', label: 'ITEM CODE', width: 110 },
            { key: 'description', label: 'DESCRIPTION', width: 120 },
            { key: 'quantity', label: 'QUANTITY', width: 62, align: 'center' },
            { key: 'weightKg', label: 'WEIGHT(KG)', width: 56 },
        ]),
        columns: [
            { key: 'no', label: '#', width: 20, align: 'center' },
            { key: 'itemName', label: 'ITEM NAME', width: 172 },
            { key: 'itemCode', label: 'ITEM CODE', width: 110, color: COLORS.greenDark },
            { key: 'description', label: 'DESCRIPTION', width: 120 },
            { key: 'quantity', label: 'QUANTITY', width: 62, align: 'center' },
            { key: 'weightKg', label: 'WEIGHT(KG)', width: 56, align: 'left' },
        ],
    })

    drawTotalWeightCard(doc, input.totalWeight)
    drawFooterRows(doc, input.footerRows)

    doc.end()
    return stream
}
