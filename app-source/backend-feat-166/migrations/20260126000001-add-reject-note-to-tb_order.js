'use strict';

/**
 * Migration: Add rejectNote column to tb_order
 * Purpose: Store latest rejection note (if any)
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_order', 'rejectNote', {
            type: Sequelize.STRING(1000),
            allowNull: true,
            comment: 'Latest rejection note (nullable)',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_order', 'rejectNote');
    },
};
