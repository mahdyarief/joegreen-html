'use strict'

async function columnExists(queryInterface, tableName, columnName) {
    const table = await queryInterface.describeTable(tableName)
    return Boolean(table[columnName])
}

async function addColumnIfMissing(queryInterface, tableName, columnName, definition) {
    if (!(await columnExists(queryInterface, tableName, columnName))) {
        await queryInterface.addColumn(tableName, columnName, definition)
    }
}

async function removeColumnIfExists(queryInterface, tableName, columnName) {
    if (await columnExists(queryInterface, tableName, columnName)) {
        await queryInterface.removeColumn(tableName, columnName)
    }
}

module.exports = {
    async up(queryInterface, Sequelize) {
        await addColumnIfMissing(queryInterface, 'tb_bc_blanket_sales_orders', 'projectCode', {
            type: Sequelize.STRING(20),
            allowNull: true,
            comment: 'BC BSO projectcode. Becomes local Project.code during project materialization',
        })

        await addColumnIfMissing(queryInterface, 'tb_bc_blanket_sales_orders', 'shipToAddress', {
            type: Sequelize.STRING(100),
            allowNull: true,
            comment: 'BC BSO ship-to address line 1',
        })

        await addColumnIfMissing(queryInterface, 'tb_bc_blanket_sales_orders', 'shipToAddress2', {
            type: Sequelize.STRING(50),
            allowNull: true,
            comment: 'BC BSO ship-to address line 2',
        })

        await addColumnIfMissing(queryInterface, 'tb_bc_blanket_sales_orders', 'shipToContact', {
            type: Sequelize.STRING(100),
            allowNull: true,
            comment: 'BC BSO ship-to contact',
        })

        await addColumnIfMissing(queryInterface, 'tb_bc_blanket_sales_orders', 'shipToPostCode', {
            type: Sequelize.STRING(20),
            allowNull: true,
            comment: 'BC BSO ship-to postal code',
        })
    },

    async down(queryInterface) {
        await removeColumnIfExists(queryInterface, 'tb_bc_blanket_sales_orders', 'shipToPostCode')
        await removeColumnIfExists(queryInterface, 'tb_bc_blanket_sales_orders', 'shipToContact')
        await removeColumnIfExists(queryInterface, 'tb_bc_blanket_sales_orders', 'shipToAddress2')
        await removeColumnIfExists(queryInterface, 'tb_bc_blanket_sales_orders', 'shipToAddress')
        await removeColumnIfExists(queryInterface, 'tb_bc_blanket_sales_orders', 'projectCode')
    },
}
