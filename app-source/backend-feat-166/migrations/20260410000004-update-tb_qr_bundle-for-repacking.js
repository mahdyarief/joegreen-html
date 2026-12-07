'use strict';

module.exports = {
    async up(queryInterface) {
        await queryInterface.sequelize.query(
            "ALTER TABLE tb_qr_bundle MODIFY COLUMN status ENUM('QR_GENERATED','IN_STOCK','STOCK_OUT','INVALID') NOT NULL DEFAULT 'QR_GENERATED'"
        )
    },

    async down(queryInterface) {
        await queryInterface.sequelize.query(
            "ALTER TABLE tb_qr_bundle MODIFY COLUMN status ENUM('QR_GENERATED','IN_STOCK','STOCK_OUT','CANCELLED') NOT NULL DEFAULT 'QR_GENERATED'"
        )
    },
}
