'use strict';

/**
 * Migration: Create tb_customer table
 * Purpose: Customer company entity (not user account)
 * Relationship: 1 Customer (company) can have N Account (users)
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_customer', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
            },
            registrationNumber: {
                type: Sequelize.STRING(20),
                allowNull: false,
            },
            company: {
                type: Sequelize.STRING(150),
                allowNull: false,
            },
            name: {
                type: Sequelize.STRING(120),
                allowNull: false,
                comment: 'PIC name',
            },
            email: {
                type: Sequelize.STRING(254),
                allowNull: false,
                comment: 'PIC email (not for login)',
            },
            status: {
                type: Sequelize.ENUM('ACTIVE', 'INACTIVE'),
                allowNull: false,
                defaultValue: 'ACTIVE',
            },
            phone: {
                type: Sequelize.STRING(20),
                allowNull: true,
            },
            postalCode: {
                type: Sequelize.STRING(10),
                allowNull: true,
            },
            fullAddress: {
                type: Sequelize.STRING(500),
                allowNull: true,
            },
            otherDetails: {
                type: Sequelize.TEXT,
                allowNull: true,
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

        // Unique index for registrationNumber
        await queryInterface.addIndex('tb_customer', ['registrationNumber'], {
            unique: true,
            name: 'idx_customer_registration_unique',
        });

        // Unique index for company name
        await queryInterface.addIndex('tb_customer', ['company'], {
            unique: true,
            name: 'idx_customer_company_unique',
        });

        // Index for status
        await queryInterface.addIndex('tb_customer', ['status'], {
            name: 'idx_customer_status',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_customer');
    },
};
