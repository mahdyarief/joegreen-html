'use strict';

/**
 * Migration: Create tb_item table
 * Purpose: Physical goods derived from Product Master (per itemCode & length)
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_item', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (UUID v7)',
            },
            ProductMasterId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_product_master',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'FK to tb_product_master',
            },
            itemCode: {
                type: Sequelize.STRING(40),
                allowNull: false,
                comment: 'Derived item code (unique)',
            },
            lengthMm: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: true,
                comment: 'Fixed item length in mm',
            },
            stockPcs: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                comment: 'Cached stock pcs (derived from bundle status)',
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

        await queryInterface.addIndex('tb_item', ['itemCode'], {
            unique: true,
            name: 'idx_item_item_code_unique',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_item');
    },
};
