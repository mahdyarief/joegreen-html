import { describe, expect, it } from 'vitest'
import config from '../../../src/config/AllConfig'
import { DROPDOWN_CONTEXT } from '../../../src/constants/AppConstants'
import { ProductMastersDropdownQuerySchema } from '../../../src/schemas/DropdownSchema'

describe('Product Masters Dropdown planning context', () => {
    const context = DROPDOWN_CONTEXT.PRODUCTION_PLANNING

    it('allows the existing query without context', () => {
        const query = { search: 'Panel', category: 'ACCESSORY', status: 'DRAFT' }
        expect(ProductMastersDropdownQuerySchema.parse(query)).toStrictEqual(query)
    })

    it('accepts planning context independently of filters and coerces the existing limit', () => {
        const query = { context, search: 'Panel', category: 'ACCESSORY', status: 'DRAFT' }
        const pageSize = config.env.DROPDOWN_MAX_PAGE_SIZE

        expect(ProductMastersDropdownQuerySchema.parse({ ...query, pageSize: String(pageSize) }))
            .toStrictEqual({ ...query, pageSize })
    })

    it.each(['', 'production_planning', 'UNKNOWN', null])('rejects invalid context %s', (context) => {
        expect(ProductMastersDropdownQuerySchema.safeParse({ context }).success).toBe(false)
    })

    it.each([0, 1.5, config.env.DROPDOWN_MAX_PAGE_SIZE + 1])('rejects invalid pageSize %s', (pageSize) => {
        expect(ProductMastersDropdownQuerySchema.safeParse({ context, pageSize }).success).toBe(false)
    })

    it('coerces explicit dimension strings and does not cap remaining lane length to panel length', () => {
        expect(ProductMastersDropdownQuerySchema.parse({
            context, thicknessMm: '100', diameterMm: '0', availableLengthMm: '100000',
        })).toStrictEqual({ context, thicknessMm: 100, diameterMm: 0, availableLengthMm: 100000 })
        expect(ProductMastersDropdownQuerySchema.parse({ availableLengthMm: 0 }))
            .toStrictEqual({ availableLengthMm: 0 })
    })

    for (const field of ['thicknessMm', 'diameterMm', 'availableLengthMm'] as const) {
        it.each(['', ' ', null, true, [], ['100'], 'invalid', -1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1].map(value => ({ value })))(
            'rejects invalid ' + field + ' %j',
            ({ value }) => {
                expect(ProductMastersDropdownQuerySchema.safeParse({ [field]: value }).success).toBe(false)
            }
        )
    }

    it.each([{ thicknessMm: 0 }, { thicknessMm: 1000 }, { diameterMm: 256 }])(
        'rejects dimensions outside existing master bounds %j', (query) => {
            expect(ProductMastersDropdownQuerySchema.safeParse(query).success).toBe(false)
        }
    )

    it('allows independent filters without changing the no-context projection contract', () => {
        expect(ProductMastersDropdownQuerySchema.parse({ diameterMm: '0' })).toStrictEqual({ diameterMm: 0 })
        expect(ProductMastersDropdownQuerySchema.parse({ thicknessMm: 999, diameterMm: 255 }))
            .toStrictEqual({ thicknessMm: 999, diameterMm: 255 })
    })
})
