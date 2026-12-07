'use strict';

module.exports = {
    /** Add server-owned committed PCS with zero initialization; historical QR/stock data is not an allocation backfill. */
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_order_item', 'qtyProductionPlanned', {
            type: Sequelize.INTEGER.UNSIGNED,
            allowNull: false,
            defaultValue: 0,
            comment: 'Committed PANEL planning quantity in PCS, including produced commitments; not actual production',
        })
    },

    /** Remove only the foundation counter; no product, QR, stock or BC schema is changed. */
    async down(queryInterface) {
        await queryInterface.removeColumn('tb_order_item', 'qtyProductionPlanned')
    },
}
