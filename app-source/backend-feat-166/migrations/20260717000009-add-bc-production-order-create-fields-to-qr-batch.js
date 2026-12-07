'use strict'

module.exports = {
    // Add QR Batch fields required to track Generate QR -> BC Create Production Order state.
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_qr_batch', 'bcProductionOrderCreateStatus', {
            type: Sequelize.TINYINT.UNSIGNED,
            allowNull: true,
            comment: 'BC Create Production Order status code: 1=PENDING, 2=PROCESSING, 3=SUCCESS, 4=FAILED',
        })

        await queryInterface.addColumn('tb_qr_batch', 'bcProdOrderEntryNo', {
            type: Sequelize.INTEGER.UNSIGNED,
            allowNull: true,
            comment: 'BC actJGPProdOrderEntries entryNo returned from Create Production Order staging',
        })

        await queryInterface.addColumn('tb_qr_batch', 'bcProdOrderDueDate', {
            type: Sequelize.DATEONLY,
            allowNull: true,
            comment: 'Due date sent to BC Create Production Order staging',
        })

        await queryInterface.addColumn('tb_qr_batch', 'bcProdOrderLocationCode', {
            type: Sequelize.STRING(10),
            allowNull: true,
            comment: 'Location code sent to BC Create Production Order staging',
        })

        await queryInterface.addColumn('tb_qr_batch', 'bcProductionOrderCreateError', {
            type: Sequelize.TEXT,
            allowNull: true,
            comment: 'Sanitized latest BC Create Production Order failure message',
        })

        await queryInterface.sequelize.query(
            "ALTER TABLE tb_bc_integration_outbox MODIFY COLUMN flowType ENUM('SO_STAGING','PRODUCTION_ENTRY','PRODUCTION_ORDER_CREATE') NOT NULL COMMENT 'BC write flow type'"
        )
    },

    // Roll back QR Batch BC create state fields and restore the previous outbox flow enum.
    async down(queryInterface) {
        await queryInterface.sequelize.query(
            "ALTER TABLE tb_bc_integration_outbox MODIFY COLUMN flowType ENUM('SO_STAGING','PRODUCTION_ENTRY') NOT NULL COMMENT 'BC write flow type'"
        )

        await queryInterface.removeColumn('tb_qr_batch', 'bcProductionOrderCreateError')
        await queryInterface.removeColumn('tb_qr_batch', 'bcProdOrderLocationCode')
        await queryInterface.removeColumn('tb_qr_batch', 'bcProdOrderDueDate')
        await queryInterface.removeColumn('tb_qr_batch', 'bcProdOrderEntryNo')
        await queryInterface.removeColumn('tb_qr_batch', 'bcProductionOrderCreateStatus')
    },
}
