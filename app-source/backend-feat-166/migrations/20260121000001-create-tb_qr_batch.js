'use strict';

/**
 * Migration: Create tb_qr_batch table
 * Purpose: Production batch (1 batch = 1 item)
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_qr_batch', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (UUID v7)',
            },
            batchCode: {
                type: Sequelize.STRING(30),
                allowNull: false,
                comment: 'Batch code (BATCH-YYMMNNNN)',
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
            ProjectId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                references: {
                    model: 'tb_project',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL',
                comment: 'FK to tb_project (optional)',
            },
            totalBundles: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: 'Total bundles in this batch',
            },
            totalPieces: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: 'Total pieces in this batch',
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

        await queryInterface.addIndex('tb_qr_batch', ['batchCode'], {
            unique: true,
            name: 'idx_qr_batch_code_unique',
        });

        await queryInterface.addIndex('tb_qr_batch', ['ItemId'], {
            name: 'idx_qr_batch_item',
        });

        await queryInterface.addIndex('tb_qr_batch', ['ProjectId'], {
            name: 'idx_qr_batch_project',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_qr_batch');
    },
};
