'use strict'

const REPLACEMENTS = [
    { table: 'tb_stock_movement', name: 'idx_stock_movement_item_created_id', fields: ['ItemId', 'createdAt', 'id'] },
    { table: 'tb_stock_movement_bundle', name: 'idx_stock_movement_bundle_bundle_movement', fields: ['BundleId', 'StockMovementId'] },
]

function hasFields(index, fields) {
    return index.fields.length === fields.length && index.fields.every((field, position) => field.attribute === fields[position] && !field.length)
}

async function ensureIndex(queryInterface, table, name, fields) {
    const indexes = await queryInterface.showIndex(table)
    const existing = indexes.find((index) => index.name === name)
    if (existing) {
        if (existing.unique || !hasFields(existing, fields)) {
            throw new Error(`${name} has an unexpected definition. Review schema drift before retrying.`)
        }
        return
    }
    await queryInterface.addIndex(table, fields, { name })
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface) {
        for (const { table, name, fields } of REPLACEMENTS) {
            await ensureIndex(queryInterface, table, name, fields)
            // Refresh after adding the replacement: MySQL may already remove its automatic FK index.
            const indexes = await queryInterface.showIndex(table)
            for (const index of indexes) {
                if (!index.unique && !index.primary && hasFields(index, [fields[0]])) {
                    await queryInterface.removeIndex(table, index.name)
                }
            }
        }
    },

    async down(queryInterface) {
        for (const { table, name, fields } of [...REPLACEMENTS].reverse()) {
            const indexes = await queryInterface.showIndex(table)
            if (!indexes.some((index) => hasFields(index, [fields[0]]))) {
                await ensureIndex(queryInterface, table, fields[0], [fields[0]])
            }
            // Keep an FK-supporting index before dropping the composite replacement.
            if (indexes.some((index) => index.name === name)) {
                await queryInterface.removeIndex(table, name)
            }
        }
    },
}
