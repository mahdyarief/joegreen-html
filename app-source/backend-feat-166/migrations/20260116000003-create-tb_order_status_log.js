'use strict';

/**
 * Migration: Create tb_order_status_log table
 * Purpose: Audit trail for order status changes
 * Relationship: N StatusLogs belong to 1 Order
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_order_status_log', {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (surrogate)',
            },

            // Relation
            OrderId: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: false,
                references: {
                    model: 'tb_order',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to tb_order',
            },

            // Status transition
            fromStatus: {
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
                comment: 'Previous order status (NULL for initial state)',
            },
            toStatus: {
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
                comment: 'New order status',
            },

            // Actor
            ActionByAccountId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_account',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'Account who performed the action',
            },
            actorRole: {
                type: Sequelize.STRING(50),
                allowNull: false,
                comment: 'Role at the time of action (CustomerCreator, CustomerApprover, Admin, System)',
            },

            // Note
            note: {
                type: Sequelize.TEXT,
                allowNull: true,
                comment: 'Required for rejection, optional otherwise',
            },

            // Timestamp (only createdAt, logs are immutable)
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Status change timestamp',
            },
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_order_status_log');
    },
};
