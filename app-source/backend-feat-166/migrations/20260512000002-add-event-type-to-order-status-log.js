'use strict';

/**
 * PL-165 foundation.
 * Adds compact order timeline event metadata for replacement-claim events.
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_order_status_log', 'eventType', {
            type: Sequelize.TINYINT.UNSIGNED,
            allowNull: false,
            defaultValue: 1,
            comment: 'Order timeline event type code: 1=ORDER_STATUS_CHANGED, 2=ORDER_ACTION, 21=REPLACEMENT_CLAIM_SUBMITTED, 22=REPLACEMENT_CLAIM_UNDER_REVIEW, 23=REPLACEMENT_CLAIM_APPROVED, 24=REPLACEMENT_CLAIM_REJECTED',
        })

        await queryInterface.addColumn('tb_order_status_log', 'OrderReplacementClaimId', {
            type: Sequelize.CHAR(36),
            allowNull: true,
            references: {
                model: 'tb_order_replacement_claim',
                key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL',
            comment: 'Optional FK to tb_order_replacement_claim for replacement-claim timeline events',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_order_status_log', 'OrderReplacementClaimId')
        await queryInterface.removeColumn('tb_order_status_log', 'eventType')
    },
}
