'use strict';

/**
 * Migration: Create tb_permission table
 * Purpose: Store permission catalog for RBAC
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_permission', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (UUID v7)',
            },
            code: {
                type: Sequelize.STRING(120),
                allowNull: false,
                comment: 'Unique permission code (e.g., order.order.read_any)',
            },
            name: {
                type: Sequelize.STRING(120),
                allowNull: false,
                comment: 'Permission display name',
            },
            description: {
                type: Sequelize.STRING(255),
                allowNull: true,
                comment: 'Permission description for admin role management UI',
            },
            audience: {
                type: Sequelize.ENUM('INTERNAL', 'EXTERNAL', 'BOTH'),
                allowNull: false,
                comment: 'Permission audience: INTERNAL, EXTERNAL, or BOTH',
            },
            path: {
                type: Sequelize.JSON,
                allowNull: false,
                comment: 'UI grouping path (e.g., [Master Data, Truck])',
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
        })

        await queryInterface.addIndex('tb_permission', ['code'], {
            unique: true,
            name: 'idx_permission_code_unique',
        })
    },
    async down(queryInterface) {
        await queryInterface.dropTable('tb_permission')
    },
}

