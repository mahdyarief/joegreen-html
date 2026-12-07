import { col, fn, Op } from 'sequelize'
import { badRequestWithParams, conflictErrorWithParams } from '../../../helpers/ErrorHelper'
import { ProductMasterModel } from '../../../models/ProductMasterModel'

const BC_LINKED_PRODUCT_MASTER_CANNOT_BE_DELETED_KEY = 'BcLinkedProductMasterCannotBeDeleted'
const PRODUCT_MASTER_ASSIGNED_TO_ORDER_ITEMS_KEY = 'ProductMasterStillAssignedToOrderItems'
const PRODUCT_MASTER_ASSIGNED_TO_ITEMS_KEY = 'ProductMasterStillAssignedToItems'
const PRODUCT_MASTER_ASSIGNED_TO_PROJECTS_KEY = 'ProductMasterStillAssignedToProjects'

interface ReferenceCountRow {
    ProductMasterId: string
    count: number | string
}

/**
 * ProductMasterDeleteGuardHelper
 *
 * Encapsulates business guards that must pass before a product master can be soft-deleted.
 */
export class ProductMasterDeleteGuardHelper {
    /**
     * BC-linked product masters are source-owned by Business Central and must stay restorable/syncable.
     */
    ensureProductMasterIsNotLinkedToBc(product: ProductMasterModel): void {
        if (!product.externalKey) {
            return
        }

        throw conflictErrorWithParams(BC_LINKED_PRODUCT_MASTER_CANNOT_BE_DELETED_KEY, {
            code: product.code,
        })
    }

    /**
     * Block delete once the product has been used in transactional order items.
     */
    async ensureProductMasterIsNotAssignedToOrderItems(productMasterId: string): Promise<void> {
        const count = await DB_PRIMARY.OrderItem.count({
            where: {
                ProductMasterId: productMasterId,
            },
        })

        if (count > 0) {
            throw badRequestWithParams(PRODUCT_MASTER_ASSIGNED_TO_ORDER_ITEMS_KEY, {
                count: String(count),
            })
        }
    }

    /**
     * Block delete once downstream Item rows already exist for this product.
     */
    async ensureProductMasterIsNotAssignedToItems(productMasterId: string): Promise<void> {
        const count = await DB_PRIMARY.Item.count({
            where: {
                ProductMasterId: productMasterId,
            },
        })

        if (count > 0) {
            throw badRequestWithParams(PRODUCT_MASTER_ASSIGNED_TO_ITEMS_KEY, {
                count: String(count),
            })
        }
    }

    /**
     * Block delete while the product is still whitelisted in any project.
     */
    async ensureProductMasterIsNotAssignedToProjects(productMasterId: string): Promise<void> {
        const count = await DB_PRIMARY.ProjectAllowedProduct.count({
            where: {
                ProductMasterId: productMasterId,
            },
        })

        if (count > 0) {
            throw badRequestWithParams(PRODUCT_MASTER_ASSIGNED_TO_PROJECTS_KEY, {
                count: String(count),
            })
        }
    }

    /**
     * Run all single-delete blockers in parallel for lower latency.
     */
    async ensureProductMasterCanBeDeleted(product: ProductMasterModel): Promise<void> {
        this.ensureProductMasterIsNotLinkedToBc(product)

        await Promise.all([
            this.ensureProductMasterIsNotAssignedToOrderItems(product.id),
            this.ensureProductMasterIsNotAssignedToItems(product.id),
            this.ensureProductMasterIsNotAssignedToProjects(product.id),
        ])
    }

    /**
     * Bulk variant: fail-fast using the first product that is still used by order items.
     */
    async ensureProductMastersAreNotAssignedToOrderItems(products: ProductMasterModel[]): Promise<void> {
        const rows = await DB_PRIMARY.OrderItem.findAll({
            where: {
                ProductMasterId: {
                    [Op.in]: products.map((product) => product.id),
                },
            },
            attributes: ['ProductMasterId', [fn('COUNT', col('*')), 'count']],
            group: ['ProductMasterId'],
            raw: true,
        }) as unknown as ReferenceCountRow[]

        if (rows.length === 0) {
            return
        }

        const countByProductId = new Map(
            rows.map((row) => [row.ProductMasterId, Number(row.count)])
        )

        const firstBlockingProduct = products.find((product) => countByProductId.has(product.id))
        if (!firstBlockingProduct) {
            return
        }

        throw badRequestWithParams(PRODUCT_MASTER_ASSIGNED_TO_ORDER_ITEMS_KEY, {
            count: String(countByProductId.get(firstBlockingProduct.id) || 0),
        })
    }

    /**
     * Bulk variant: fail-fast using the first product that already has Item rows.
     */
    async ensureProductMastersAreNotAssignedToItems(products: ProductMasterModel[]): Promise<void> {
        const rows = await DB_PRIMARY.Item.findAll({
            where: {
                ProductMasterId: {
                    [Op.in]: products.map((product) => product.id),
                },
            },
            attributes: ['ProductMasterId', [fn('COUNT', col('*')), 'count']],
            group: ['ProductMasterId'],
            raw: true,
        }) as unknown as ReferenceCountRow[]

        if (rows.length === 0) {
            return
        }

        const countByProductId = new Map(
            rows.map((row) => [row.ProductMasterId, Number(row.count)])
        )

        const firstBlockingProduct = products.find((product) => countByProductId.has(product.id))
        if (!firstBlockingProduct) {
            return
        }

        throw badRequestWithParams(PRODUCT_MASTER_ASSIGNED_TO_ITEMS_KEY, {
            count: String(countByProductId.get(firstBlockingProduct.id) || 0),
        })
    }

    /**
     * Bulk variant: fail-fast using the first product still linked to project whitelists.
     */
    async ensureProductMastersAreNotAssignedToProjects(products: ProductMasterModel[]): Promise<void> {
        const rows = await DB_PRIMARY.ProjectAllowedProduct.findAll({
            where: {
                ProductMasterId: {
                    [Op.in]: products.map((product) => product.id),
                },
            },
            attributes: ['ProductMasterId', [fn('COUNT', col('*')), 'count']],
            group: ['ProductMasterId'],
            raw: true,
        }) as unknown as ReferenceCountRow[]

        if (rows.length === 0) {
            return
        }

        const countByProductId = new Map(
            rows.map((row) => [row.ProductMasterId, Number(row.count)])
        )

        const firstBlockingProduct = products.find((product) => countByProductId.has(product.id))
        if (!firstBlockingProduct) {
            return
        }

        throw badRequestWithParams(PRODUCT_MASTER_ASSIGNED_TO_PROJECTS_KEY, {
            count: String(countByProductId.get(firstBlockingProduct.id) || 0),
        })
    }

    /**
     * Bulk variant: fail when any requested product master is BC-linked.
     */
    ensureProductMastersAreNotLinkedToBc(products: ProductMasterModel[]): void {
        const firstBcLinkedProduct = products.find((product) => Boolean(product.externalKey))
        if (!firstBcLinkedProduct) {
            return
        }

        throw conflictErrorWithParams(BC_LINKED_PRODUCT_MASTER_CANNOT_BE_DELETED_KEY, {
            code: firstBcLinkedProduct.code,
        })
    }

    /**
     * Run all bulk-delete blockers in parallel for lower latency.
     */
    async ensureProductMastersCanBeDeleted(products: ProductMasterModel[]): Promise<void> {
        this.ensureProductMastersAreNotLinkedToBc(products)

        await Promise.all([
            this.ensureProductMastersAreNotAssignedToOrderItems(products),
            this.ensureProductMastersAreNotAssignedToItems(products),
            this.ensureProductMastersAreNotAssignedToProjects(products),
        ])
    }
}

export const productMasterDeleteGuardHelper = new ProductMasterDeleteGuardHelper()
