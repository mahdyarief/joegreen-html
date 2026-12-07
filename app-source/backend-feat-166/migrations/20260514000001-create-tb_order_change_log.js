'use strict';

/**
 * Migration: Create tb_order_change_log table
 * Purpose: Persist structured order edit deltas for PL-163 foundation
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_order_change_log', {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (auto-increment)',
            },
            OrderId: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: false,
                comment: 'FK to tb_order',
                references: {
                    model: 'tb_order',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
            },
            ActionByAccountId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                comment: 'FK to tb_account for the actor who changed the order',
                references: {
                    model: 'tb_account',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
            },
            actorRole: {
                type: Sequelize.STRING(50),
                allowNull: false,
                comment: 'Snapshot of actor role label at change time',
            },
            changeType: {
                type: Sequelize.STRING(50),
                allowNull: false,
                comment: 'Business change type for the successful order edit event',
            },
            summaryJson: {
                type: Sequelize.JSON,
                allowNull: false,
                comment: 'Structured business-facing diff payload for email and future FE detail view',
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Record creation timestamp',
            },
        });

        await queryInterface.addIndex('tb_order_change_log', ['OrderId', 'createdAt'], {
            name: 'idx_order_change_log_order_created',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_order_change_log');
    },
};
