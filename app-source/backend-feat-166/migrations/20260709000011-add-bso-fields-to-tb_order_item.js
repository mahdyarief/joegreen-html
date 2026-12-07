'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_order_item', 'BcBlanketSalesOrderLineId', {
            type: Sequelize.CHAR(36),
            allowNull: true,
            comment: 'Nullable local BC BSO line reference id for SO staging flow',
        });

        await queryInterface.addColumn('tb_order_item', 'bcBlanketOrderNo', {
            type: Sequelize.STRING(20),
            allowNull: true,
            comment: 'Snapshot of BC Blanket Sales Order No. for this order item',
        });

        await queryInterface.addColumn('tb_order_item', 'bcBlanketOrderLineNo', {
            type: Sequelize.INTEGER,
            allowNull: true,
            comment: 'Snapshot of BC Blanket Sales Order Line No. for SO staging',
        });

        await queryInterface.addColumn('tb_order_item', 'bcBlanketOrderLineItemNo', {
            type: Sequelize.STRING(20),
            allowNull: true,
            comment: 'Snapshot of BC Item No. from selected BSO line',
        });

        await queryInterface.addIndex('tb_order_item', ['BcBlanketSalesOrderLineId'], {
            name: 'idx_order_item_bc_bso_line',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('tb_order_item', 'idx_order_item_bc_bso_line');
        await queryInterface.removeColumn('tb_order_item', 'bcBlanketOrderLineItemNo');
        await queryInterface.removeColumn('tb_order_item', 'bcBlanketOrderLineNo');
        await queryInterface.removeColumn('tb_order_item', 'bcBlanketOrderNo');
        await queryInterface.removeColumn('tb_order_item', 'BcBlanketSalesOrderLineId');
    },
};
