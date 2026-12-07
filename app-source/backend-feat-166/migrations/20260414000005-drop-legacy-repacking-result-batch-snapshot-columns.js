'use strict';

async function columnExists(queryInterface, tableName, columnName) {
    const table = await queryInterface.describeTable(tableName)
    return Boolean(table[columnName])
}

async function removeColumnIfExists(queryInterface, tableName, columnName) {
    if (await columnExists(queryInterface, tableName, columnName)) {
        await queryInterface.removeColumn(tableName, columnName)
    }
}

async function addColumnIfMissing(queryInterface, tableName, columnName, definition) {
    if (!(await columnExists(queryInterface, tableName, columnName))) {
        await queryInterface.addColumn(tableName, columnName, definition)
    }
}

module.exports = {
    async up(queryInterface) {
        await removeColumnIfExists(queryInterface, 'tb_repacking_result_batch', 'snapItemName')
        await removeColumnIfExists(queryInterface, 'tb_repacking_result_batch', 'snapDisplaySpecification')
    },

    async down(queryInterface, Sequelize) {
        await addColumnIfMissing(queryInterface, 'tb_repacking_result_batch', 'snapItemName', {
            type: Sequelize.STRING(150),
            allowNull: true,
        })
        await addColumnIfMissing(queryInterface, 'tb_repacking_result_batch', 'snapDisplaySpecification', {
            type: Sequelize.STRING(120),
            allowNull: true,
        })
    },
}
