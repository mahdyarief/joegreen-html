'use strict';

/**
 * Migration: Create tb_project_account junction table
 * Purpose: M:N relationship between Project and Account
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_project_account', {
            ProjectId: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                references: {
                    model: 'tb_project',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to tb_project',
            },
            AccountId: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                references: {
                    model: 'tb_account',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to tb_account',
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
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_project_account');
    },
};

