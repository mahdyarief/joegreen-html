'use strict'

async function columnExists(queryInterface, tableName, columnName) {
    const table = await queryInterface.describeTable(tableName)
    return Boolean(table[columnName])
}

module.exports = {
    async up(queryInterface) {
        if (await columnExists(queryInterface, 'tb_project', 'bcBlanketOrderNo')) {
            await queryInterface.removeColumn('tb_project', 'bcBlanketOrderNo')
        }
    },

    async down(queryInterface, Sequelize) {
        if (!(await columnExists(queryInterface, 'tb_project', 'bcBlanketOrderNo'))) {
            await queryInterface.addColumn('tb_project', 'bcBlanketOrderNo', {
                type: Sequelize.STRING(20),
                allowNull: true,
                comment: 'Snapshot of BC Blanket Sales Order No. linked to this project',
            })
        }
    },
}
