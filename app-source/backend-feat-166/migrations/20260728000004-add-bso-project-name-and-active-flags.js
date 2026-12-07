'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_bc_blanket_sales_orders', 'projectName', {
            type: Sequelize.STRING(50),
            allowNull: true,
            comment: 'BC BSO project name used as local Project name source',
        })

        await queryInterface.addColumn('tb_bc_blanket_sales_orders', 'isActiveFromBc', {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: true,
            comment: 'True when BSO header is present in latest BC sync/import',
        })

        await queryInterface.addColumn('tb_bc_blanket_sales_order_lines', 'isActiveFromBc', {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: true,
            comment: 'True when BSO line is present in latest BC sync/import',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_bc_blanket_sales_order_lines', 'isActiveFromBc')
        await queryInterface.removeColumn('tb_bc_blanket_sales_orders', 'isActiveFromBc')
        await queryInterface.removeColumn('tb_bc_blanket_sales_orders', 'projectName')
    },
}
