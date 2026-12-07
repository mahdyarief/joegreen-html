'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_product_master', 'deletedAt', {
            type: Sequelize.DATE,
            allowNull: true,
            comment: 'Soft delete timestamp',
        })

        await queryInterface.addIndex('tb_product_master', ['deletedAt'], {
            name: 'idx_product_master_deleted_at',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('tb_product_master', 'idx_product_master_deleted_at')
        await queryInterface.removeColumn('tb_product_master', 'deletedAt')
    },
}
