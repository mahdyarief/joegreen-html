'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_order', 'BcBlanketSalesOrderId', {
            type: Sequelize.CHAR(36),
            allowNull: true,
            comment: 'Nullable local BC BSO header reference id for SO staging flow',
        });

        await queryInterface.addColumn('tb_order', 'bcBlanketOrderNo', {
            type: Sequelize.STRING(20),
            allowNull: true,
            comment: 'Snapshot of BC Blanket Sales Order No. selected for this order',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_order', 'bcBlanketOrderNo');
        await queryInterface.removeColumn('tb_order', 'BcBlanketSalesOrderId');
    },
};
