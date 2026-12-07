'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_order_replacement_claim', 'code', {
            type: Sequelize.STRING(50),
            allowNull: true,
            comment: 'Generated replacement claim code (RPLC-{orderCode}-{n})',
        })
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_order_replacement_claim', 'code', {
            type: Sequelize.STRING(40),
            allowNull: true,
            comment: 'Generated replacement claim code (RPLC-{orderCode}-{n})',
        })
    },
}
