'use strict'

const INDEX_NAME = 'idx_order_customer_po_suffix_unique'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    /**
     * Add uniqueness only after the column and non-null duplicate checks pass.
     * Existing correctly named indexes permit retry; conflicting definitions fail
     * for operator review. No duplicate data is repaired automatically.
     */
    async up(queryInterface, Sequelize) {
        const columns = await queryInterface.describeTable('tb_order')
        if (!columns.customerPoSuffix) {
            throw new Error('tb_order.customerPoSuffix is missing. Apply the customer PO column migration first.')
        }
        const duplicates = await queryInterface.sequelize.query(
            `SELECT customerPoSuffix, COUNT(*) AS orderCount FROM tb_order
             WHERE customerPoSuffix IS NOT NULL
             GROUP BY customerPoSuffix HAVING COUNT(*) > 1 LIMIT 1`,
            { type: Sequelize.QueryTypes.SELECT }
        )
        if (duplicates.length > 0) {
            throw new Error('Duplicate non-null customerPoSuffix values exist. Resolve them before adding the unique index. No order data is rewritten by this migration.')
        }
        const indexes = await queryInterface.showIndex('tb_order')
        const existing = indexes.find((index) => index.name === INDEX_NAME)
        if (existing) {
            if (!existing.unique || existing.fields.length !== 1 || existing.fields[0].attribute !== 'customerPoSuffix') {
                throw new Error(`${INDEX_NAME} exists with an unexpected definition. Review schema drift before retrying.`)
            }
            return
        }
        // No DDL rollback assumption. Pause order writes during preflight/index creation.
        await queryInterface.addIndex('tb_order', ['customerPoSuffix'], {
            name: INDEX_NAME,
            unique: true,
        })
    },

    /** Remove only this index, retaining both PO metadata columns and their values. */
    async down(queryInterface) {
        const indexes = await queryInterface.showIndex('tb_order')
        if (indexes.some((index) => index.name === INDEX_NAME)) {
            await queryInterface.removeIndex('tb_order', INDEX_NAME)
        }
    },
}
