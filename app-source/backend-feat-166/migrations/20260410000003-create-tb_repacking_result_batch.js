'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_repacking_result_batch', {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (auto-increment)',
            },
            RepackingId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_repacking',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to tb_repacking',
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
            classification: {
                type: Sequelize.ENUM('REPACKING', 'RECUTTING'),
                allowNull: false,
                comment: 'Result batch classification within the repacking action',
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
            snapItemCode: {
                type: Sequelize.STRING(40),
                allowNull: false,
                comment: 'Snapshot of result item code',
            },
            snapLengthMm: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: true,
                comment: 'Snapshot of result item length in mm',
            },
            snapItemName: {
                type: Sequelize.STRING(150),
                allowNull: false,
                comment: 'Snapshot of result item display name',
            },
            snapDisplaySpecification: {
                type: Sequelize.STRING(120),
                allowNull: true,
                comment: 'Snapshot of result display specification',
            },
            snapBatchCode: {
                type: Sequelize.STRING(30),
                allowNull: false,
                comment: 'Snapshot of result batch code',
            },
            snapTotalBundles: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: 'Snapshot of total bundles in result batch',
            },
            snapTotalPieces: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: 'Snapshot of total pieces in result batch',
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

        await queryInterface.addIndex('tb_repacking_result_batch', ['QrBatchId'], {
            unique: true,
            name: 'idx_repacking_result_batch_qr_batch_unique',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_repacking_result_batch')
    },
}
