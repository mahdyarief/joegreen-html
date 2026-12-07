'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_project', 'BcBlanketSalesOrderId', {
            type: Sequelize.CHAR(36),
            allowNull: true,
            references: {
                model: 'tb_bc_blanket_sales_orders',
                key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'RESTRICT',
            comment: 'Nullable local BC Blanket Sales Order header reference selected for this project',
        });

        await queryInterface.addColumn('tb_project', 'bcBlanketOrderNo', {
            type: Sequelize.STRING(20),
            allowNull: true,
            comment: 'Snapshot of BC Blanket Sales Order No. linked to this project',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_project', 'bcBlanketOrderNo');
        await queryInterface.removeColumn('tb_project', 'BcBlanketSalesOrderId');
    },
};
