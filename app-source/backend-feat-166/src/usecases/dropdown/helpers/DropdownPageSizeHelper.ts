import config from '../../../config/AllConfig'

/**
 * Resolve the final dropdown limit when the client omits pageSize.
 * The default and max values are separate config knobs:
 * default controls omitted pageSize, max is enforced by DropdownSchema.
 */
export const resolveDropdownPageSize = (
    pageSize?: number,
    defaultPageSize: number = config.env.DROPDOWN_DEFAULT_PAGE_SIZE
): number => pageSize ?? defaultPageSize

/**
 * Resolve item dropdown limit separately because item volume can be much larger.
 */
export const resolveItemDropdownPageSize = (pageSize?: number): number =>
    resolveDropdownPageSize(pageSize, config.env.ITEM_DROPDOWN_DEFAULT_PAGE_SIZE)
