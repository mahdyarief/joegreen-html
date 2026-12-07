import { describe, expect, it } from 'vitest'
import config from '../../../../src/config/AllConfig'
import {
    resolveDropdownPageSize,
    resolveItemDropdownPageSize,
} from '../../../../src/usecases/dropdown/helpers/DropdownPageSizeHelper'

describe('DropdownPageSizeHelper', () => {
    it('should use global dropdown default when pageSize is omitted', () => {
        expect(resolveDropdownPageSize()).toBe(config.env.DROPDOWN_DEFAULT_PAGE_SIZE)
    })

    it('should use item dropdown default when item pageSize is omitted', () => {
        expect(resolveItemDropdownPageSize()).toBe(config.env.ITEM_DROPDOWN_DEFAULT_PAGE_SIZE)
    })

    it('should keep explicit pageSize when provided', () => {
        expect(resolveDropdownPageSize(15)).toBe(15)
        expect(resolveItemDropdownPageSize(15)).toBe(15)
    })
})
