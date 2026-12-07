'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_bc_blanket_sales_order_lines', {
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
            documentNo: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: 'BC Blanket Sales Order document number; first part of business upsert key',
            },
            lineNo: {
                type: Sequelize.INTEGER,
                allowNull: false,
                comment: 'BC Blanket Sales Order line number; second part of business upsert key',
            },
            itemNo: {
                type: Sequelize.STRING(20),
                allowNull: true,
                comment: 'BC item number candidate from BSO line no field',
            },
            description: {
                type: Sequelize.STRING(100),
                allowNull: true,
                comment: 'BC BSO line description',
            },
            description2: {
                type: Sequelize.STRING(50),
                allowNull: true,
                comment: 'BC BSO line description 2',
            },
            quantity: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC BSO line contract quantity',
            },
            uom: {
                type: Sequelize.STRING(10),
                allowNull: true,
                comment: 'BC BSO line unit of measure',
            },
            locationCode: {
                type: Sequelize.STRING(10),
                allowNull: true,
                comment: 'BC BSO line location code',
            },
            thickness: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC BSO line thickness dimension',
            },
            hollow: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC BSO line hollow dimension/count',
            },
            diameter: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC BSO line diameter dimension',
            },
            width: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC BSO line width dimension',
            },
            length: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC BSO line length dimension',
            },
            wiredNonWired: {
                type: Sequelize.STRING(30),
                allowNull: true,
                comment: 'BC BSO line wired/non-wired value',
            },
            panel: {
                type: Sequelize.STRING(20),
                allowNull: true,
                comment: 'BC BSO line panel value',
            },
            uom2nd: {
                type: Sequelize.STRING(10),
                allowNull: true,
                comment: 'BC BSO line secondary unit of measure',
            },
            unitPrice: {
                type: Sequelize.DECIMAL(18, 4),
                allowNull: true,
                comment: 'BC BSO line unit price snapshot',
            },
            outstandingQuantity: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC BSO line outstanding quantity snapshot',
            },
            discountAmount: {
                type: Sequelize.DECIMAL(18, 4),
                allowNull: true,
                comment: 'BC BSO line discount amount',
            },
            lineAmount: {
                type: Sequelize.DECIMAL(18, 4),
                allowNull: true,
                comment: 'BC BSO line amount',
            },
            rawPayload: {
                type: Sequelize.JSON,
                allowNull: false,
                comment: 'Full raw BC BSO line payload for audit and future mapping changes',
            },
            lastSyncedAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Last time this BC BSO line row was upserted locally',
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

        await queryInterface.addIndex('tb_bc_blanket_sales_order_lines', ['documentNo', 'lineNo'], {
            unique: true,
            name: 'idx_tb_bc_bso_lines_document_no_line_no_unique',
        })

        await queryInterface.addIndex('tb_bc_blanket_sales_order_lines', ['documentNo'], {
            name: 'idx_tb_bc_bso_lines_document_no',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_bc_blanket_sales_order_lines')
    },
}
