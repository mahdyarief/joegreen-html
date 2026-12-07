'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_customer', 'deletedAt', {
            type: Sequelize.DATE,
            allowNull: true,
            comment: 'Soft delete timestamp',
        })

        await queryInterface.addColumn('tb_account', 'deletedAt', {
            type: Sequelize.DATE,
            allowNull: true,
            comment: 'Soft delete timestamp',
        })

        await queryInterface.addColumn('tb_role', 'deletedAt', {
            type: Sequelize.DATE,
            allowNull: true,
            comment: 'Soft delete timestamp',
        })

        await queryInterface.addIndex('tb_customer', ['deletedAt'], {
            name: 'idx_customer_deleted_at',
        })

        await queryInterface.addIndex('tb_account', ['deletedAt'], {
            name: 'idx_account_deleted_at',
        })

        await queryInterface.addIndex('tb_role', ['deletedAt'], {
            name: 'idx_role_deleted_at',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('tb_role', 'idx_role_deleted_at')
        await queryInterface.removeIndex('tb_account', 'idx_account_deleted_at')
        await queryInterface.removeIndex('tb_customer', 'idx_customer_deleted_at')

        await queryInterface.removeColumn('tb_role', 'deletedAt')
        await queryInterface.removeColumn('tb_account', 'deletedAt')
        await queryInterface.removeColumn('tb_customer', 'deletedAt')
    },
}
