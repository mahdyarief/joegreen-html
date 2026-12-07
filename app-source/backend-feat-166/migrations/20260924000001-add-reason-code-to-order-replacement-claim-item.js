'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_order_replacement_claim_item', 'reasonCode', {
            type: Sequelize.STRING(40),
            allowNull: true,
            comment: 'Selected reason code; null for claims created before reason codes were required',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_order_replacement_claim_item', 'reasonCode')
    },
}
