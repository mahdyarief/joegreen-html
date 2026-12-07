'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_order', 'orderCode', {
            type: Sequelize.STRING(35),
            allowNull: false,
            comment: 'Order code: ProjectCode/yyyy/mm/000001',
        })
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_order', 'orderCode', {
            type: Sequelize.STRING(30),
            allowNull: false,
            comment: 'Order code: ProjectCode/yyyy/mm/000001',
        })
    },
}
