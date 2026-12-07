'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_order', 'truckBelowToleranceTon', {
            type: Sequelize.DECIMAL(5, 2),
            allowNull: true,
            comment: 'Truck lower tolerance snapshot in tons at order save time',
        })

        await queryInterface.addColumn('tb_order', 'truckAboveToleranceTon', {
            type: Sequelize.DECIMAL(5, 2),
            allowNull: true,
            comment: 'Truck upper tolerance snapshot in tons at order save time',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_order', 'truckAboveToleranceTon')
        await queryInterface.removeColumn('tb_order', 'truckBelowToleranceTon')
    },
}
