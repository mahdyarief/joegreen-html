'use strict';

/**
 * Migration: Create tb_system_setting table
 * Purpose: Centralized system configuration storage
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_system_setting', {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (auto-increment)',
            },
            key: {
                type: Sequelize.STRING(100),
                allowNull: false,
                comment: 'Setting key (unique)',
            },
            value: {
                type: Sequelize.STRING(255),
                allowNull: false,
                comment: 'Setting value (raw string)',
            },
            valueType: {
                type: Sequelize.ENUM('INT', 'BOOL', 'STRING'),
                allowNull: false,
                comment: 'Value type for parsing',
            },
            status: {
                type: Sequelize.ENUM('ACTIVE', 'INACTIVE'),
                allowNull: false,
                defaultValue: 'ACTIVE',
                comment: 'Setting status',
            },
            description: {
                type: Sequelize.STRING(255),
                allowNull: true,
                comment: 'Setting description',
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

        await queryInterface.addIndex('tb_system_setting', ['key'], {
            unique: true,
            name: 'idx_system_setting_key_unique',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_system_setting');
    },
};
