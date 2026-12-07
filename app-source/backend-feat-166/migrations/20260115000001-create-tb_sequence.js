'use strict';

/**
 * Migration: Create tb_sequence table
 * Purpose: Race-condition safe sequence generator
 * 
 * Supports:
 * - Global sequences (never reset): period = '0'
 * - Yearly sequences: period = '2026'
 * - Monthly sequences: period = '2026-01'
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_sequence', {
            name: {
                type: Sequelize.STRING(50),
                allowNull: false,
                primaryKey: true,
                comment: 'Sequence identifier (e.g., customer_registration, project_code)',
            },
            period: {
                type: Sequelize.STRING(10),
                allowNull: false,
                primaryKey: true,
                defaultValue: '0',
                comment: 'Reset period: 0=global, 2026=yearly, 2026-01=monthly',
            },
            currentValue: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
            },
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_sequence');
    },
};
