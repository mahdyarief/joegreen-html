'use strict';

/**
 * Migration: Create tb_delivery_blackout table
 * Purpose: Blackout date ranges for delivery scheduling
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_delivery_blackout', {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (auto-increment)',
            },
            type: {
                type: Sequelize.ENUM('HOLIDAY', 'OPERATIONAL'),
                allowNull: false,
                comment: 'Blackout type',
            },
            startDate: {
                type: Sequelize.DATEONLY,
                allowNull: false,
                comment: 'Blackout start date (inclusive)',
            },
            endDate: {
                type: Sequelize.DATEONLY,
                allowNull: false,
                comment: 'Blackout end date (inclusive)',
            },
            reason: {
                type: Sequelize.STRING(255),
                allowNull: true,
                comment: 'Blackout reason',
            },
            status: {
                type: Sequelize.ENUM('ACTIVE', 'INACTIVE'),
                allowNull: false,
                defaultValue: 'ACTIVE',
                comment: 'Record status',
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

        await queryInterface.addIndex('tb_delivery_blackout', ['status', 'startDate', 'endDate'], {
            name: 'idx_delivery_blackout_status_dates',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_delivery_blackout');
    },
};
