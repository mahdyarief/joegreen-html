import { describe, expect, it } from 'vitest'
import { QR_LABEL_PRINT } from '../../../../src/constants/AppConstants'
import { calculateQrLabelLayout, splitLabelItemCode } from '../../../../src/helpers/QrBatchLabelPdfHelper'

const mmToPt = (mm: number) => (mm * 72) / 25.4

describe('QrBatchLabelPdfHelper', () => {
    describe('calculateQrLabelLayout', () => {
        const pageWidth = mmToPt(QR_LABEL_PRINT.LABEL_SIZE_MM.WIDTH)
        const pageHeight = mmToPt(QR_LABEL_PRINT.LABEL_SIZE_MM.HEIGHT)
        const margin = mmToPt(QR_LABEL_PRINT.LABEL_SIZE_MM.MARGIN)
        const contentHeight = pageHeight - margin * 2

        it('places the label text block before the QR block', () => {
            const layout = calculateQrLabelLayout({ pageWidth, contentHeight, margin })

            expect(layout.textX).toBeLessThan(layout.qrX)
        })

        it('keeps the text block ending before the QR gap', () => {
            const layout = calculateQrLabelLayout({ pageWidth, contentHeight, margin })

            expect(layout.textX + layout.textWidth + layout.gap).toBeCloseTo(layout.qrX)
        })

        it('keeps the QR block inside the right margin', () => {
            const layout = calculateQrLabelLayout({ pageWidth, contentHeight, margin })

            expect(layout.qrX + layout.qrSize).toBeCloseTo(pageWidth - margin)
        })
    })

    describe('splitLabelItemCode', () => {
        // `generatePanelWireTail` can emit seven tails. The previous pattern
        // enumerated only three, so V##/T##/F##/N0V silently printed as a clipped
        // single row. Every tail is covered here so that gap cannot reappear.
        it.each([
            ['W60', 'PC20064146001000W60-0008', 'PC2006414600', '1000W60-0008'],
            ['V54', 'PC20064146001000V54-0008', 'PC2006414600', '1000V54-0008'],
            ['T30', 'PC20064146001000T30-0008', 'PC2006414600', '1000T30-0008'],
            ['F45', 'PC20064146001000F45-0008', 'PC2006414600', '1000F45-0008'],
            ['N00', 'PC20064146001000N00-0008', 'PC2006414600', '1000N00-0008'],
            ['NV', 'PC20064146001000NV-0008', 'PC2006414600', '1000NV-0008'],
            ['N0V', 'PC20064146001000N0V-0008', 'PC2006414600', '1000N0V-0008'],
        ])('splits a %s tail before the length segment', (_tail, bundleCode, line1, line2) => {
            expect(splitLabelItemCode(bundleCode)).toEqual({
                itemCodeLine1: line1,
                itemCodeLine2: line2,
                trusted: true,
            })
        })

        it.each([
            ['W60', 'PC20064146001000W60', 'PC2006414600', '1000W60'],
            ['V54', 'PC20064146001000V54', 'PC2006414600', '1000V54'],
            ['N0V', 'PC20064146001000N0V', 'PC2006414600', '1000N0V'],
        ])('splits a %s tail without a bundle sequence', (_tail, bundleCode, line1, line2) => {
            expect(splitLabelItemCode(bundleCode)).toEqual({
                itemCodeLine1: line1,
                itemCodeLine2: line2,
                trusted: true,
            })
        })

        it('keeps the head at the fixed dimension width', () => {
            const { itemCodeLine1 } = splitLabelItemCode('PC20064146001000V54-0008')

            expect(itemCodeLine1).toHaveLength(QR_LABEL_PRINT.DISPLAY_HEAD_LENGTH)
        })

        it('falls back to a single row for accessory codes', () => {
            // Accessories have no panel structure — a single row is correct here,
            // and `trusted: false` records that nothing was actually parsed.
            expect(splitLabelItemCode('20000015')).toEqual({
                itemCodeLine1: '20000015',
                itemCodeLine2: '',
                trusted: false,
            })
        })

        it('falls back to a single row for an unparseable code', () => {
            expect(splitLabelItemCode('NOT-A-PANEL-CODE')).toEqual({
                itemCodeLine1: 'NOT-A-PANEL-CODE',
                itemCodeLine2: '',
                trusted: false,
            })
        })

        it('falls back when the length segment exceeds four digits', () => {
            // A five-digit length cannot be told apart from the width segment, so
            // the split is refused rather than guessed. Schemas cap lengthMm at
            // ITEM.MAX_PANEL_LENGTH_MM precisely so this cannot occur.
            expect(splitLabelItemCode('PC200641460012000W60-0008').trusted).toBe(false)
        })
    })
})

