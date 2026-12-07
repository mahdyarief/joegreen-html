'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_project_bso_line_product', 'isActiveFromBc', {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: true,
            comment: 'True when source BSO line is active/present from latest BC sync/import',
        })

        await queryInterface.addColumn('tb_project_bso_line_product', 'lastSyncedAt', {
            type: Sequelize.DATE,
            allowNull: true,
            comment: 'Last time this Project-BSO line mapping was refreshed from BC sync/import',
        })

        await queryInterface.removeIndex(
            'tb_project_bso_line_product',
            'idx_project_bso_line_project_product_length'
        )

        await queryInterface.addIndex(
            'tb_project_bso_line_product',
            ['ProjectId', 'ProductMasterId', 'lengthMm', 'bcBlanketOrderLineNo'],
            {
                name: 'idx_project_bso_line_project_product_length_line',
            }
        )
    },

    async down(queryInterface) {
        await queryInterface.removeIndex(
            'tb_project_bso_line_product',
            'idx_project_bso_line_project_product_length_line'
        )

        await queryInterface.addIndex(
            'tb_project_bso_line_product',
            ['ProjectId', 'ProductMasterId', 'lengthMm'],
            {
                name: 'idx_project_bso_line_project_product_length',
            }
        )

        await queryInterface.removeColumn('tb_project_bso_line_product', 'lastSyncedAt')
        await queryInterface.removeColumn('tb_project_bso_line_product', 'isActiveFromBc')
    },
}
