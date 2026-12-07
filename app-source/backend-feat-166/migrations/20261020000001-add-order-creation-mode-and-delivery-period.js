'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface) {
        // Keep both additions in one ALTER because MySQL/MariaDB DDL is not transactionally rolled back.
        await queryInterface.sequelize.query(`
            ALTER TABLE \`tb_order\`
                ADD COLUMN \`orderCreationMode\` ENUM('COMBINE', 'REPEAT', 'SPLIT') NULL DEFAULT NULL
                    COMMENT 'Delivery creation mode; null for legacy/self collection, cleared on switch to self collection; never replayed on edit',
                ADD COLUMN \`deliveryPeriod\` ENUM('DAY', 'WEEK', 'MONTH') NULL DEFAULT NULL
                    COMMENT 'Selected delivery period; null for legacy/self collection or when edited dates no longer match the selection'
        `)
    },

    /** Dropping the metadata columns retains order items and delivery dates. */
    async down(queryInterface) {
        await queryInterface.sequelize.query(`
            ALTER TABLE \`tb_order\`
                DROP COLUMN \`deliveryPeriod\`,
                DROP COLUMN \`orderCreationMode\`
        `)
    },
}
