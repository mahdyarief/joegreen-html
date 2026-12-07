'use strict';

/**
 * Migration: Create tb_notification table
 * Purpose: User notifications (simple, single table)
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_notification', {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (auto-increment)',
            },
            title: {
                type: Sequelize.STRING(255),
                allowNull: false,
                comment: 'Notification title',
            },
            message: {
                type: Sequelize.STRING(500),
                allowNull: false,
                comment: 'Notification message',
            },
            UserId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                comment: 'FK to tb_account',
                references: {
                    model: 'tb_account',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
            },
            ProjectId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                comment: 'FK to tb_project (nullable for admin/global)',
                references: {
                    model: 'tb_project',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL',
            },
            type: {
                type: Sequelize.STRING(50),
                allowNull: false,
                comment: 'Notification type (e.g., ORDER_CREATED)',
            },
            ref: {
                type: Sequelize.STRING(50),
                allowNull: false,
                comment: 'Reference entity (e.g., order)',
            },
            RefId: {
                type: Sequelize.STRING(50),
                allowNull: false,
                comment: 'Reference entity id (uuid or numeric id)',
            },
            isRead: {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                defaultValue: false,
                comment: 'Read status',
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Record creation timestamp',
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Record last update timestamp',
            },
        });

        await queryInterface.addIndex('tb_notification', ['UserId', 'isRead'], {
            name: 'idx_notification_user_read',
        });
        await queryInterface.addIndex('tb_notification', ['ProjectId'], {
            name: 'idx_notification_project',
        });
        await queryInterface.addIndex('tb_notification', ['ref', 'RefId'], {
            name: 'idx_notification_ref',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_notification');
    },
};
