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
        await addColumnIfMissing(queryInterface, 'tb_project', 'bcBlanketOrderNo', {
            type: Sequelize.STRING(20),
            allowNull: true,
            comment: 'BC Blanket Sales Order No. for BC-owned project identity; separate from Project code/projectcode',
        })

        await addColumnIfMissing(queryInterface, 'tb_project', 'shipToContact', {
            type: Sequelize.STRING(100),
            allowNull: true,
            comment: 'BC ship-to contact copied from BSO header and editable locally for MVP',
        })

        await queryInterface.changeColumn('tb_project', 'postalCode', {
            type: Sequelize.STRING(20),
            allowNull: true,
            comment: 'Project postal code. BC-owned projects copy BC shipToPostCode',
        })
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_project', 'postalCode', {
            type: Sequelize.STRING(10),
            allowNull: true,
            comment: 'Postal code',
        })

        await removeColumnIfExists(queryInterface, 'tb_project', 'shipToContact')
        await removeColumnIfExists(queryInterface, 'tb_project', 'bcBlanketOrderNo')
    },
}
