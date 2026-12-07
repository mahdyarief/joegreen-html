'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_bc_released_prod_orders', 'isActiveFromBc', {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: true,
            comment: 'True when this BC production order header appeared in the latest successful Production Order sync',
        })

        await queryInterface.addColumn('tb_bc_released_prod_order_lines', 'isActiveFromBc', {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: true,
            comment: 'True when this BC production order line appeared in the latest successful Production Order sync',
        })

        await queryInterface.addColumn('tb_bc_resources', 'isActiveFromBc', {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: true,
            comment: 'True when this BC Resource appeared in the latest successful Production Order sync',
        })

        await queryInterface.addIndex('tb_bc_released_prod_order_lines', ['isActiveFromBc', 'localMatchStatus', 'ProductMasterId', 'ItemId'], {
            name: 'idx_tb_bc_rel_prod_order_lines_active_dropdown',
        })

        await queryInterface.addIndex('tb_bc_resources', ['isActiveFromBc', 'no'], {
            name: 'idx_tb_bc_resources_active_no',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('tb_bc_resources', 'idx_tb_bc_resources_active_no')
        await queryInterface.removeIndex('tb_bc_released_prod_order_lines', 'idx_tb_bc_rel_prod_order_lines_active_dropdown')
        await queryInterface.removeColumn('tb_bc_resources', 'isActiveFromBc')
        await queryInterface.removeColumn('tb_bc_released_prod_order_lines', 'isActiveFromBc')
        await queryInterface.removeColumn('tb_bc_released_prod_orders', 'isActiveFromBc')
    },
}
