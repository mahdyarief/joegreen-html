'use strict';

module.exports = {
    async up(queryInterface) {
        await queryInterface.sequelize.query(
            "ALTER TABLE tb_stock_movement MODIFY COLUMN refType ENUM('BATCH','ORDER_ITEM','MANUAL','REPACKING') NOT NULL"
        )
    },

    async down(queryInterface) {
        await queryInterface.sequelize.query(
            "ALTER TABLE tb_stock_movement MODIFY COLUMN refType ENUM('BATCH','ORDER_ITEM','MANUAL') NOT NULL"
        )
    },
}
