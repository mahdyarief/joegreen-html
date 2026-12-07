'use strict';

/**
 * Migration: Add index for order fulfillment checks
 */
module.exports = {
    async up(queryInterface) {
        await queryInterface.addIndex('tb_order_item', ['OrderId', 'category', 'fulfillmentStatus'], {
            name: 'idx_order_item_fulfillment',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('tb_order_item', 'idx_order_item_fulfillment');
    },
};
