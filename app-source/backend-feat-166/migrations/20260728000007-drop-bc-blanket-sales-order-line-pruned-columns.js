'use strict'

async function columnExists(queryInterface, tableName, columnName) {
    const table = await queryInterface.describeTable(tableName)
    return Boolean(table[columnName])
}

async function removeColumnIfExists(queryInterface, tableName, columnName) {
    if (await columnExists(queryInterface, tableName, columnName)) {
        await queryInterface.removeColumn(tableName, columnName)
    }
}

async function addColumnIfMissing(queryInterface, Sequelize, tableName, columnName, definition) {
    if (!(await columnExists(queryInterface, tableName, columnName))) {
        await queryInterface.addColumn(tableName, columnName, definition)
    }
}

module.exports = {
    async up(queryInterface) {
        await removeColumnIfExists(queryInterface, 'tb_bc_blanket_sales_order_lines', 'locationCode')
        await removeColumnIfExists(queryInterface, 'tb_bc_blanket_sales_order_lines', 'unitPrice')
        await removeColumnIfExists(queryInterface, 'tb_bc_blanket_sales_order_lines', 'discountAmount')
        await removeColumnIfExists(queryInterface, 'tb_bc_blanket_sales_order_lines', 'lineAmount')
    },

    async down(queryInterface, Sequelize) {
        await addColumnIfMissing(queryInterface, Sequelize, 'tb_bc_blanket_sales_order_lines', 'locationCode', {
            type: Sequelize.STRING(10),
            allowNull: true,
            comment: 'BC location code from BSO line',
        })

        await addColumnIfMissing(queryInterface, Sequelize, 'tb_bc_blanket_sales_order_lines', 'unitPrice', {
            type: Sequelize.DECIMAL(18, 4),
            allowNull: true,
            comment: 'BC unit price snapshot',
        })

        await addColumnIfMissing(queryInterface, Sequelize, 'tb_bc_blanket_sales_order_lines', 'discountAmount', {
            type: Sequelize.DECIMAL(18, 4),
            allowNull: true,
            comment: 'BC discount amount snapshot',
        })

        await addColumnIfMissing(queryInterface, Sequelize, 'tb_bc_blanket_sales_order_lines', 'lineAmount', {
            type: Sequelize.DECIMAL(18, 4),
            allowNull: true,
            comment: 'BC line amount snapshot',
        })
    },
}
