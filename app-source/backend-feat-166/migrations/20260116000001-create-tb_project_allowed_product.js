'use strict';

/**
 * Migration: Create tb_project_allowed_product junction table
 * Purpose: M:N relationship between Project and ProductMaster (whitelist)
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_project_allowed_product', {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
                comment: 'Surrogate primary key',
            },
            ProjectId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_project',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to tb_project',
            },
            ProductMasterId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_product_master',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to tb_product_master',
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
                comment: 'Record creation timestamp',
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Record last update timestamp',
            },
        });

        // Composite unique constraint
        await queryInterface.addIndex('tb_project_allowed_product', ['ProjectId', 'ProductMasterId'], {
            unique: true,
            name: 'idx_pap_project_product_unique',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_project_allowed_product');
    },
};
