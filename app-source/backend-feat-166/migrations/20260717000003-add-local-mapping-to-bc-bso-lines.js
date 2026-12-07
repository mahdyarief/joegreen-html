'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_bc_blanket_sales_order_lines', 'ItemId', {
            type: Sequelize.CHAR(36),
            allowNull: true,
            comment: 'Matched local tb_item id resolved during BC BSO sync',
        })

        await queryInterface.addColumn('tb_bc_blanket_sales_order_lines', 'ProductMasterId', {
            type: Sequelize.CHAR(36),
            allowNull: true,
            comment: 'Matched local tb_product_master id resolved during BC BSO sync',
        })

        await queryInterface.addColumn('tb_bc_blanket_sales_order_lines', 'localMatchStatus', {
            type: Sequelize.ENUM('MATCHED', 'UNMATCHED'),
            allowNull: true,
            comment: 'Local mapping status resolved during BC BSO sync',
        })

        await queryInterface.addColumn('tb_bc_blanket_sales_order_lines', 'localMatchReason', {
            type: Sequelize.STRING(100),
            allowNull: true,
            comment: 'Optional reason when localMatchStatus is UNMATCHED',
        })

        await queryInterface.addIndex('tb_bc_blanket_sales_order_lines', ['documentNo', 'localMatchStatus'], {
            name: 'idx_tb_bc_bso_lines_doc_local_match',
        })

        await queryInterface.addIndex('tb_bc_blanket_sales_order_lines', ['ProductMasterId', 'ItemId'], {
            name: 'idx_tb_bc_bso_lines_local_product_item',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('tb_bc_blanket_sales_order_lines', 'idx_tb_bc_bso_lines_local_product_item')
        await queryInterface.removeIndex('tb_bc_blanket_sales_order_lines', 'idx_tb_bc_bso_lines_doc_local_match')
        await queryInterface.removeColumn('tb_bc_blanket_sales_order_lines', 'localMatchReason')
        await queryInterface.removeColumn('tb_bc_blanket_sales_order_lines', 'localMatchStatus')
        await queryInterface.removeColumn('tb_bc_blanket_sales_order_lines', 'ProductMasterId')
        await queryInterface.removeColumn('tb_bc_blanket_sales_order_lines', 'ItemId')
    },
}
