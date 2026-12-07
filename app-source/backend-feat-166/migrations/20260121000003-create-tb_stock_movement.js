'use strict';

/**
 * Migration: Create tb_stock_movement table
 * Purpose: Stock movement log (audit/UI history only)
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_stock_movement', {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (auto-increment)',
            },
            ItemId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_item',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'FK to tb_item',
            },
            movementType: {
                type: Sequelize.ENUM('IN', 'OUT'),
                allowNull: false,
                comment: 'Movement type',
            },
            qty: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: 'Moved quantity (pcs)',
            },
            qtyBefore: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: 'Stock qty before movement',
            },
            qtyAfter: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: 'Stock qty after movement',
            },
            refType: {
                type: Sequelize.ENUM('BATCH', 'ORDER'),
                allowNull: false,
                comment: 'Reference type',
            },
            refId: {
                type: Sequelize.STRING(36),
                allowNull: false,
                comment: 'Reference ID (UUID or BIGINT as string)',
            },
            refCode: {
                type: Sequelize.STRING(50),
                allowNull: false,
                comment: 'Reference code (e.g., orderCode, batchCode)',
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

        await queryInterface.addIndex('tb_stock_movement', ['refType', 'refId'], {
            name: 'idx_stock_movement_ref',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_stock_movement');
    },
};
