'use strict';

/**
 * Migration: Update tb_stock_movement refType + refId type
 * - refType: ENUM('BATCH','ORDER_ITEM')
 * - refId: CHAR(36)
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        // await queryInterface.removeIndex('tb_stock_movement', 'idx_stock_movement_ref');

        await queryInterface.changeColumn('tb_stock_movement', 'refType', {
            type: Sequelize.ENUM('BATCH', 'ORDER_ITEM'),
            allowNull: false,
            comment: 'Reference type',
        });

        // // Ensure composite index exists
        // await queryInterface.addIndex('tb_stock_movement', ['refType', 'refId'], {
        //     name: 'idx_stock_movement_ref',
        // });
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_stock_movement', 'refType', {
            type: Sequelize.ENUM('BATCH', 'ORDER'),
            allowNull: false,
        });
    },
};
