'use strict';

/**
 * PL-164 foundation.
 * Adds UNDER_REVIEW as an official replacement-claim status.
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_order_replacement_claim', 'status', {
            type: Sequelize.ENUM('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED'),
            allowNull: false,
            defaultValue: 'SUBMITTED',
            comment: 'Replacement claim status',
        })
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_order_replacement_claim', 'status', {
            type: Sequelize.ENUM('SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELLED'),
            allowNull: false,
            defaultValue: 'SUBMITTED',
            comment: 'Replacement claim status',
        })
    },
}
