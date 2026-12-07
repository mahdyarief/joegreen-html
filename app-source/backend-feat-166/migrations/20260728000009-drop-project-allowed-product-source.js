'use strict'

async function columnExists(queryInterface, tableName, columnName) {
    const table = await queryInterface.describeTable(tableName)
    return Boolean(table[columnName])
}

module.exports = {
    async up(queryInterface) {
        if (await columnExists(queryInterface, 'tb_project_allowed_product', 'source')) {
            await queryInterface.removeColumn('tb_project_allowed_product', 'source')
        }
    },

    async down(queryInterface, Sequelize) {
        if (!(await columnExists(queryInterface, 'tb_project_allowed_product', 'source'))) {
            await queryInterface.addColumn('tb_project_allowed_product', 'source', {
                type: Sequelize.ENUM('MANUAL', 'BSO'),
                allowNull: false,
                defaultValue: 'MANUAL',
                comment: 'Allowed product source: manually selected or generated from linked BC BSO lines',
            })
        }
    },
}
