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
        await removeColumnIfExists(queryInterface, 'tb_bc_blanket_sales_orders', 'billToCustomerNo')
        await removeColumnIfExists(queryInterface, 'tb_bc_blanket_sales_orders', 'currencyCode')
    },

    async down(queryInterface, Sequelize) {
        await addColumnIfMissing(queryInterface, Sequelize, 'tb_bc_blanket_sales_orders', 'billToCustomerNo', {
            type: Sequelize.STRING(20),
            allowNull: true,
            comment: 'BC bill-to customer number from BSO header',
        })

        await addColumnIfMissing(queryInterface, Sequelize, 'tb_bc_blanket_sales_orders', 'currencyCode', {
            type: Sequelize.STRING(10),
            allowNull: true,
            comment: 'BC currency code from BSO header',
        })
    },
}
