'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_repacking_source_bundle', {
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
            QrBundleId: {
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
            previousStatus: {
                type: Sequelize.ENUM('QR_GENERATED', 'IN_STOCK'),
                allowNull: false,
                comment: 'Bundle status before crushing',
            },
            isStockDeducted: {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                defaultValue: false,
                comment: 'True when crushing deducts cached stock',
            },
            snapBundleCode: {
                type: Sequelize.STRING(40),
                allowNull: false,
                comment: 'Snapshot of source bundle code',
            },
            snapItemId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                comment: 'Snapshot of source item ID',
            },
            snapItemCode: {
                type: Sequelize.STRING(40),
                allowNull: false,
                comment: 'Snapshot of source item code',
            },
            snapLengthMm: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: true,
                comment: 'Snapshot of source item length in mm',
            },
            snapItemName: {
                type: Sequelize.STRING(150),
                allowNull: false,
                comment: 'Snapshot of source item display name',
            },
            snapDisplaySpecification: {
                type: Sequelize.STRING(120),
                allowNull: true,
                comment: 'Snapshot of source display specification',
            },
            snapPiecesCount: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: 'Snapshot of source bundle pieces count',
            },
            snapBatchCode: {
                type: Sequelize.STRING(30),
                allowNull: false,
                comment: 'Snapshot of source batch code',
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

        await queryInterface.addIndex('tb_repacking_source_bundle', ['RepackingId', 'QrBundleId'], {
            unique: true,
            name: 'idx_repacking_source_bundle_unique',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_repacking_source_bundle')
    },
}
