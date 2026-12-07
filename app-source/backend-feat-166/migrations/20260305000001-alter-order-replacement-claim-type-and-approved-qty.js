'use strict';

/**
 * Migration:
 * - Add type column to tb_order_replacement_claim
 * - Add approvedQty column to tb_order_replacement_claim_item
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_order_replacement_claim', 'type', {
            type: Sequelize.ENUM('PHYSICAL_REPLACEMENT', 'CREDIT'),
            allowNull: false,
            defaultValue: 'PHYSICAL_REPLACEMENT',
            comment: 'Replacement handling type',
            after: 'code',
        })

        await queryInterface.addColumn('tb_order_replacement_claim_item', 'approvedQty', {
            type: Sequelize.INTEGER.UNSIGNED,
            allowNull: false,
            defaultValue: 0,
            comment: 'Approved quantity per item (set during review)',
            after: 'claimQty',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_order_replacement_claim_item', 'approvedQty')
        await queryInterface.removeColumn('tb_order_replacement_claim', 'type')
    },
}

