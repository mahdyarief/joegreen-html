'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_bc_released_prod_order_lines', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Local UUID primary key',
            },
            bcId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                comment: 'Nullable BC API GUID; audit only',
            },
            prodOrderNo: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: 'BC Released Production Order No.; first part of business upsert key',
            },
            lineNo: {
                type: Sequelize.INTEGER,
                allowNull: false,
                comment: 'BC Released Production Order line no.; second part of business upsert key',
            },
            itemNo: {
                type: Sequelize.STRING(20),
                allowNull: true,
                comment: 'BC item no on production order line',
            },
            description: {
                type: Sequelize.STRING(100),
                allowNull: true,
                comment: 'BC production order line description',
            },
            description2: {
                type: Sequelize.STRING(50),
                allowNull: true,
                comment: 'BC production order line description 2',
            },
            quantity: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC production order line quantity',
            },
            uom: {
                type: Sequelize.STRING(10),
                allowNull: true,
                comment: 'BC production order line unit of measure',
            },
            uom2nd: {
                type: Sequelize.STRING(10),
                allowNull: true,
                comment: 'BC production order line secondary unit of measure',
            },
            quantity2nd: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC production order line secondary quantity',
            },
            finishedQuantity: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC production order line finished quantity snapshot',
            },
            remainingQuantity: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC production order line remaining quantity snapshot',
            },
            locationCode: {
                type: Sequelize.STRING(10),
                allowNull: true,
                comment: 'BC production order line location code snapshot',
            },
            thickness: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC production order line thickness dimension',
            },
            hollow: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC production order line hollow dimension/count',
            },
            diameter: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC production order line diameter dimension',
            },
            width: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC production order line width dimension',
            },
            length: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC production order line length dimension',
            },
            wiredNonWired: {
                type: Sequelize.STRING(30),
                allowNull: true,
                comment: 'BC production order line wired/non-wired value',
            },
            panel: {
                type: Sequelize.STRING(20),
                allowNull: true,
                comment: 'BC production order line panel value',
            },
            ItemId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                comment: 'Matched local tb_item id resolved during BC Production Order sync',
            },
            ProductMasterId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                comment: 'Matched local tb_product_master id resolved during BC Production Order sync',
            },
            localMatchStatus: {
                type: Sequelize.ENUM('MATCHED', 'UNMATCHED'),
                allowNull: true,
                comment: 'Local mapping status resolved during BC Production Order sync',
            },
            localMatchReason: {
                type: Sequelize.STRING(100),
                allowNull: true,
                comment: 'Optional reason when localMatchStatus is UNMATCHED',
            },
            rawPayload: {
                type: Sequelize.JSON,
                allowNull: false,
                comment: 'Full raw BC Released Production Order line payload',
            },
            lastSyncedAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Last time this BC production order line row was upserted locally',
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Record creation timestamp',
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Record update timestamp',
            },
        })

        await queryInterface.addIndex('tb_bc_released_prod_order_lines', ['prodOrderNo', 'lineNo'], {
            unique: true,
            name: 'idx_tb_bc_rel_prod_order_lines_order_line_unique',
        })

        await queryInterface.addIndex('tb_bc_released_prod_order_lines', ['localMatchStatus', 'ProductMasterId', 'ItemId'], {
            name: 'idx_tb_bc_rel_prod_order_lines_dropdown',
        })

        await queryInterface.addIndex('tb_bc_released_prod_order_lines', ['itemNo'], {
            name: 'idx_tb_bc_rel_prod_order_lines_item_no',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_bc_released_prod_order_lines')
    },
}
