'use strict';

/**
 * Batch 1 foundation for JOE-138 Cancel Order.
 * Adds final-state status support for order and replacement claim,
 * plus order status log so cancel actions can be audited safely.
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_order', 'status', {
            type: Sequelize.ENUM(
                'order_created',
                'order_rejected_by_customer',
                'order_sent',
                'order_rejected_by_admin',
                'order_confirmed',
                'order_cancelled',
                'on_delivery',
                'delivered'
            ),
            allowNull: false,
            defaultValue: 'order_created',
        })

        await queryInterface.changeColumn('tb_order_status_log', 'fromStatus', {
            type: Sequelize.ENUM(
                'order_created',
                'order_rejected_by_customer',
                'order_sent',
                'order_rejected_by_admin',
                'order_confirmed',
                'order_cancelled',
                'on_delivery',
                'delivered'
            ),
            allowNull: true,
        })

        await queryInterface.changeColumn('tb_order_status_log', 'toStatus', {
            type: Sequelize.ENUM(
                'order_created',
                'order_rejected_by_customer',
                'order_sent',
                'order_rejected_by_admin',
                'order_confirmed',
                'order_cancelled',
                'on_delivery',
                'delivered'
            ),
            allowNull: false,
        })

        await queryInterface.changeColumn('tb_order_replacement_claim', 'status', {
            type: Sequelize.ENUM('SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELLED'),
            allowNull: false,
            defaultValue: 'SUBMITTED',
        })
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_order_replacement_claim', 'status', {
            type: Sequelize.ENUM('SUBMITTED', 'APPROVED', 'REJECTED'),
            allowNull: false,
            defaultValue: 'SUBMITTED',
        })

        await queryInterface.changeColumn('tb_order_status_log', 'toStatus', {
            type: Sequelize.ENUM(
                'order_created',
                'order_rejected_by_customer',
                'order_sent',
                'order_rejected_by_admin',
                'order_confirmed',
                'on_delivery',
                'delivered'
            ),
            allowNull: false,
        })

        await queryInterface.changeColumn('tb_order_status_log', 'fromStatus', {
            type: Sequelize.ENUM(
                'order_created',
                'order_rejected_by_customer',
                'order_sent',
                'order_rejected_by_admin',
                'order_confirmed',
                'on_delivery',
                'delivered'
            ),
            allowNull: true,
        })

        await queryInterface.changeColumn('tb_order', 'status', {
            type: Sequelize.ENUM(
                'order_created',
                'order_rejected_by_customer',
                'order_sent',
                'order_rejected_by_admin',
                'order_confirmed',
                'on_delivery',
                'delivered'
            ),
            allowNull: false,
            defaultValue: 'order_created',
        })
    },
}
