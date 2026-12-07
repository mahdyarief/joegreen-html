/**
 * Shared helpers for Product Contribution reports
 */
import { ORDER, PRODUCT_MASTER } from '../../../constants/AppConstants'

interface BaseWhereResult {
    joinProject: string
    joinOrderItem: string
    whereClause: string
    replacements: Record<string, any>
}

/**
 * Build base SQL where clause and optional project join for product contribution queries.
 *
 * @param options - Filter options
 * @param options.startUtc - UTC start datetime (ISO string)
 * @param options.endUtc - UTC end datetime (ISO string)
 * @param options.CustomerId - Optional customer filter
 * @param options.requireItemId - Whether to enforce ItemId presence (default: true)
 * @returns joinProject, joinOrderItem, whereClause, and replacements map
 */
export const buildBaseWhereClause = (options: {
    startUtc: string
    endUtc: string
    CustomerId?: string
    requireItemId?: boolean
}): BaseWhereResult => {
    const where: string[] = []
    const replacements: Record<string, any> = {
        startUtc: options.startUtc,
        endUtc: options.endUtc,
        status: ORDER.STATUS.ORDER_CONFIRMED,
        category: PRODUCT_MASTER.CATEGORY.PANEL,
    }

    where.push('o.status = :status')
    where.push('o.createdAt BETWEEN :startUtc AND :endUtc')

    const requireItemId = options.requireItemId !== false
    const joinOrderItem = [
        'JOIN tb_order_item oi ON oi.OrderId = o.id',
        'AND oi.category = :category',
        requireItemId ? 'AND oi.ItemId IS NOT NULL' : '',
    ].filter(Boolean).join(' ')

    let joinProject = ''
    if (options.CustomerId) {
        joinProject = 'JOIN tb_project p ON p.id = o.ProjectId AND p.deletedAt IS NULL'
        where.push('p.CustomerId = :CustomerId')
        replacements.CustomerId = options.CustomerId
    }

    return { joinProject, joinOrderItem, whereClause: where.join(' AND '), replacements }
}
