'use strict';

/**
 * Migration: Add fulfillment cache to tb_order_item
 * - qtyOut INT UNSIGNED NOT NULL DEFAULT 0
 * - fulfillmentStatus ENUM('PENDING','FULFILLED') NOT NULL DEFAULT 'PENDING'
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_order_item', 'qtyOut', {
            type: Sequelize.INTEGER.UNSIGNED,
            allowNull: false,
            defaultValue: 0,
        });

        await queryInterface.addColumn('tb_order_item', 'fulfillmentStatus', {
            type: Sequelize.ENUM('PENDING', 'FULFILLED'),
            allowNull: false,
            defaultValue: 'PENDING',
        });
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.removeColumn('tb_order_item', 'fulfillmentStatus');
        await queryInterface.removeColumn('tb_order_item', 'qtyOut');
    },
};
