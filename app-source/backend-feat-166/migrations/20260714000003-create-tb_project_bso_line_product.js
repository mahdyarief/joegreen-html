'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_project_bso_line_product', {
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
                comment: 'FK to tb_project linked to the selected BC BSO',
            },
            ProjectAllowedProductId: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: false,
                references: {
                    model: 'tb_project_allowed_product',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to tb_project_allowed_product generated from this BSO line mapping',
            },
            BcBlanketSalesOrderId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_bc_blanket_sales_orders',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'FK to local BC Blanket Sales Order header reference',
            },
            BcBlanketSalesOrderLineId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_bc_blanket_sales_order_lines',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'FK to local BC Blanket Sales Order line reference',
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
                comment: 'FK to mapped local Product Master allowed for the project',
            },
            ItemId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                references: {
                    model: 'tb_item',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL',
                comment: 'Optional FK to mapped local panel item when BC item maps to a generated item',
            },
            bcBlanketOrderNo: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: 'Snapshot of BC Blanket Sales Order No. for SO staging',
            },
            bcBlanketOrderLineNo: {
                type: Sequelize.INTEGER,
                allowNull: false,
                comment: 'Snapshot of BC Blanket Sales Order Line No. for SO staging',
            },
            bcBlanketOrderLineItemNo: {
                type: Sequelize.STRING(20),
                allowNull: true,
                comment: 'Snapshot of BC Item No. from the mapped BSO line',
            },
            lengthMm: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: true,
                comment: 'Mapped panel length in millimeters when the BSO line maps to a local Item',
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

        await queryInterface.addIndex(
            'tb_project_bso_line_product',
            ['ProjectId', 'BcBlanketSalesOrderLineId'],
            {
                unique: true,
                name: 'idx_project_bso_line_unique',
            }
        );

        await queryInterface.addIndex(
            'tb_project_bso_line_product',
            ['ProjectId', 'ProductMasterId', 'lengthMm'],
            {
                name: 'idx_project_bso_line_project_product_length',
            }
        );
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_project_bso_line_product');
    },
};
