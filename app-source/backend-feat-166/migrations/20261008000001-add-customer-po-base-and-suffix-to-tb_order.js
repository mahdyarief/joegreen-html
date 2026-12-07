'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    /** Reject overlength references before DDL, then add nullable PO metadata without truncation/backfill. */
    async up(queryInterface, Sequelize) {
        const incompatibleOrders = await queryInterface.sequelize.query(
            'SELECT `id` FROM `tb_order` WHERE CHAR_LENGTH(`customerPoNumber`) > 35 LIMIT 1',
            { type: Sequelize.QueryTypes.SELECT }
        )
        if (incompatibleOrders.length > 0) {
            throw new Error(
                `Cannot narrow tb_order.customerPoNumber to 35 characters: order ${incompatibleOrders[0].id} exceeds the limit. Run tools/order/order-create-preflight.sql and approve remediation before retrying. No PO is truncated by this migration.`
            )
        }

        const columns = await queryInterface.describeTable('tb_order')
        const changes = ["MODIFY COLUMN `customerPoNumber` VARCHAR(35) NULL COMMENT 'Optional customer PO number'"]
        if (!columns.customerPoBase) {
            changes.push('ADD COLUMN `customerPoBase` VARCHAR(25) NULL')
        }
        if (!columns.customerPoSuffix) {
            changes.push('ADD COLUMN `customerPoSuffix` CHAR(9) NULL')
        }

        // MySQL/MariaDB DDL is not transactionally rolled back; keep the changes in one ALTER.
        // Run with order writes paused so the length preflight remains valid until ALTER completes.
        await queryInterface.sequelize.query(`ALTER TABLE \`tb_order\` ${changes.join(', ')}`)
    },

    /** Restore the old final-PO width; base/suffix values are lost unless recovered from a backup. */
    async down(queryInterface) {
        const columns = await queryInterface.describeTable('tb_order')
        const changes = ["MODIFY COLUMN `customerPoNumber` VARCHAR(50) NULL COMMENT 'Optional customer PO number'"]
        if (columns.customerPoSuffix) {
            changes.push('DROP COLUMN `customerPoSuffix`')
        }
        if (columns.customerPoBase) {
            changes.push('DROP COLUMN `customerPoBase`')
        }

        // Final POs are retained, but dropping the new columns loses their base/suffix data.
        await queryInterface.sequelize.query(`ALTER TABLE \`tb_order\` ${changes.join(', ')}`)
    },
}
