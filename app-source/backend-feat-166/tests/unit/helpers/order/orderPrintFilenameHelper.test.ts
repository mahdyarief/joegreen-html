import { describe, expect, it } from 'vitest'
import { buildOrderPrintPdfFilename } from '../../../../src/usecases/order/helpers/OrderPrintFilenameHelper'

describe('OrderPrintFilenameHelper', () => {
    it('sanitizes PL-173 order code slashes for PDF filename', () => {
        expect(buildOrderPrintPdfFilename('ABCDEFGHIJKLMNO/2026/05/000001'))
            .toBe('ABCDEFGHIJKLMNO_2026_05_000001.pdf')
    })
})
