'use strict';

/**
 * Migration: Add MANUAL to tb_stock_movement.refType enum
 * Purpose: Support manual stock-out flow without order linkage
 */
module.exports = {
    async up(queryInterface) {
        await queryInterface.sequelize.query(
            "ALTER TABLE tb_stock_movement MODIFY COLUMN refType ENUM('BATCH','ORDER_ITEM','MANUAL') NOT NULL"
        );
    },

    async down(queryInterface) {
        await queryInterface.sequelize.query(
            "ALTER TABLE tb_stock_movement MODIFY COLUMN refType ENUM('BATCH','ORDER_ITEM') NOT NULL"
        );
    }
};
