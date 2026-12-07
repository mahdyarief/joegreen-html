'use strict';

/**
 * Migration: Add displayOrder to order items
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_order_item', 'displayOrder', {
            type: Sequelize.SMALLINT.UNSIGNED,
            allowNull: false,
            comment: 'Display order of item in the order (1..n)',
        });

        await queryInterface.addIndex('tb_order_item', ['OrderId', 'displayOrder'], {
            name: 'idx_order_item_order_display_unique',
            unique: true,
        });
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('tb_order_item', 'idx_order_item_order_display_unique');
        await queryInterface.removeColumn('tb_order_item', 'displayOrder');
    },
};
