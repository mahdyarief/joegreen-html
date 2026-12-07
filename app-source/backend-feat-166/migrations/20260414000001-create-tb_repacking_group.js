'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_repacking_group', {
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
            groupNo: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: 'Display order within one repacking action',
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
                comment: 'FK to source product master',
            },
            SourceItemId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_item',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'FK to source item',
            },
            sourceItemCode: {
                type: Sequelize.STRING(40),
                allowNull: false,
                comment: 'Snapshot of source item code',
            },
            sourceLengthMm: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: 'Snapshot of source item length in mm',
            },
            snapItemName: {
                type: Sequelize.STRING(150),
                allowNull: false,
                comment: 'Snapshot of source product display name',
            },
            snapDisplaySpecification: {
                type: Sequelize.STRING(120),
                allowNull: true,
                comment: 'Snapshot of source display specification',
            },
            sourceTotalBundles: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: 'Total source bundles in this group',
            },
            sourceTotalPieces: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: 'Total source pieces in this group',
            },
            sourceTotalLengthMm: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: 'Total available source length in this group',
            },
            resultTotalBundles: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: 'Total generated result bundles in this group',
            },
            resultTotalPieces: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: 'Total generated result pieces in this group',
            },
            resultUsedLengthMm: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: 'Total source length used by result pieces',
            },
            offcutLengthMm: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: 'Remaining source length after result pieces',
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

        await queryInterface.addIndex('tb_repacking_group', ['RepackingId', 'groupNo'], {
            unique: true,
            name: 'idx_repacking_group_repacking_group_no',
        })

        await queryInterface.addIndex('tb_repacking_group', ['sourceItemCode', 'RepackingId'], {
            name: 'idx_repacking_group_source_item_code_repacking',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_repacking_group')
    },
}
