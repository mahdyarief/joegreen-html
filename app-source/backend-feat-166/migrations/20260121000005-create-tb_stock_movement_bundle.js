'use strict';

/**
 * Migration: Create tb_stock_movement_bundle table
 * Purpose: Map bundles involved in a stock movement (detail)
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_stock_movement_bundle', {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (auto-increment)',
            },
            StockMovementId: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: false,
                references: {
                    model: 'tb_stock_movement',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to tb_stock_movement',
            },
            BundleId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_qr_bundle',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'FK to tb_qr_bundle',
            },
            piecesCount: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: 'Number of pieces in this bundle for the movement',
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
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_stock_movement_bundle');
    },
};
