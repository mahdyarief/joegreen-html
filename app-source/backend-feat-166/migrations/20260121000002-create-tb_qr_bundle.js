'use strict';

/**
 * Migration: Create tb_qr_bundle table
 * Purpose: Stock unit per bundle (QR-based)
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_qr_bundle', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (UUID v7)',
            },
            bundleCode: {
                type: Sequelize.STRING(40),
                allowNull: false,
                comment: 'Unique bundle code (BATCH-YYMMNNNN-BNNNN)',
            },
            QrBatchId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_qr_batch',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'FK to tb_qr_batch',
            },
            FileId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                references: {
                    model: 'tb_upload',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL',
                comment: 'FK to tb_upload (QR image)',
            },
            piecesCount: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: 'Number of pieces in this bundle',
            },
            status: {
                type: Sequelize.ENUM('QR_GENERATED', 'IN_STOCK', 'STOCK_OUT', 'CANCELLED'),
                allowNull: false,
                defaultValue: 'QR_GENERATED',
                comment: 'Bundle status',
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

        await queryInterface.addIndex('tb_qr_bundle', ['bundleCode'], {
            unique: true,
            name: 'idx_qr_bundle_code_unique',
        });

        await queryInterface.addIndex('tb_qr_bundle', ['status'], {
            name: 'idx_qr_bundle_status',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_qr_bundle');
    },
};
