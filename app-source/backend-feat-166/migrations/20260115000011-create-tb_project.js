'use strict';

/**
 * Migration: Create tb_project table
 * Purpose: Customer projects with delivery locations
 * Relationship: 1 Customer can have N Projects
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_project', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (UUID v7)',
            },
            code: {
                type: Sequelize.CHAR(13),
                allowNull: false,
                comment: 'Auto-generated project code (Format: PRJ-YYYY-NNNN)',
            },
            name: {
                type: Sequelize.STRING(150),
                allowNull: false,
                comment: 'Project name',
            },
            CustomerId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_customer',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'FK to tb_customer (immutable after creation)',
            },
            status: {
                type: Sequelize.ENUM('ACTIVE', 'INACTIVE'),
                allowNull: false,
                defaultValue: 'ACTIVE',
                comment: 'Project status',
            },
            siteAddress: {
                type: Sequelize.STRING(500),
                allowNull: false,
                comment: 'Delivery/site address for the project',
            },
            notes: {
                type: Sequelize.TEXT,
                allowNull: true,
                comment: 'Additional notes about the project',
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

        // Unique index for project code
        await queryInterface.addIndex('tb_project', ['code'], {
            unique: true,
            name: 'idx_project_code_unique',
        });

        // Index for status filter
        await queryInterface.addIndex('tb_project', ['status'], {
            name: 'idx_project_status',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_project');
    },
};
