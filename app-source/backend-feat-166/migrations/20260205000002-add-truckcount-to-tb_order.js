'use strict';

/**
 * 2026-02-05: Order no longer duplicated per truck; use truckCount to store quantity.
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_order', 'truckCount', {
            type: Sequelize.TINYINT.UNSIGNED,
            allowNull: false,
            defaultValue: 1,
            comment: 'Number of trucks for this order (2026-02-05 change)'
        })
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_order', 'truckCount')
    },
}
