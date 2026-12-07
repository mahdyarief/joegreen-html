'use strict'

/**
 * Migration: Create tb_user_guide_role pivot table
 * Purpose: Map User Guides to the roles allowed to read them
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_user_guide_role', {
            UserGuideId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                primaryKey: true,
                references: {
                    model: 'tb_user_guide',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to tb_user_guide',
            },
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
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
                comment: 'Visibility assignment creation timestamp',
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Visibility assignment last update timestamp',
            },
        })

        await queryInterface.addIndex('tb_user_guide_role', ['RoleId', 'UserGuideId'], {
            name: 'idx_user_guide_role_role_guide',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_user_guide_role')
    },
}
