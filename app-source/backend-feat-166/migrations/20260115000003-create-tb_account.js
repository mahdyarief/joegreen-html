'use strict';

/**
 * Migration: Create tb_account table
 * Purpose: Single authentication table for all users (internal and customer users)
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_account', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
            },
            email: {
                type: Sequelize.STRING(254),
                allowNull: false,
            },
            password: {
                type: Sequelize.STRING(60),
                allowNull: false,
            },
            fullName: {
                type: Sequelize.STRING(120),
                allowNull: false,
            },
            status: {
                type: Sequelize.ENUM('ACTIVE', 'INACTIVE'),
                allowNull: false,
                defaultValue: 'ACTIVE',
            },
            RoleId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_role',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
            },
            CustomerId: {
                type: Sequelize.CHAR(36),
                allowNull: true,  // Nullable - only required for customer roles
                references: {
                    model: 'tb_customer',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: true,
            },
        });

        // Unique index for email
        await queryInterface.addIndex('tb_account', ['email'], {
            unique: true,
            name: 'idx_account_email_unique',
        });

        // Index for status filter
        await queryInterface.addIndex('tb_account', ['status'], {
            name: 'idx_account_status',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_account');
    },
};
