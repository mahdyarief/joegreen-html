'use strict';

/**
 * Migration: Create tb_role_permission pivot table
 * Purpose: Map many-to-many relation between roles and permissions
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_role_permission', {
            RoleId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                primaryKey: true,
                references: {
                    model: 'tb_role',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to tb_role',
            },
            PermissionId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                primaryKey: true,
                references: {
                    model: 'tb_permission',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to tb_permission',
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
                comment: 'Assignment creation timestamp',
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Assignment last update timestamp',
            },
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_role_permission')
    },
}

