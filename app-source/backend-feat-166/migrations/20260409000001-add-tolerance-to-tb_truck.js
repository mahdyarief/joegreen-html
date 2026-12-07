'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_truck', 'belowToleranceTon', {
            type: Sequelize.DECIMAL(5, 2),
            allowNull: false,
            defaultValue: 0,
            comment: 'Lower tolerance in tons. Lower bound = maxLoadTon - belowToleranceTon',
        })

        await queryInterface.addColumn('tb_truck', 'aboveToleranceTon', {
            type: Sequelize.DECIMAL(5, 2),
            allowNull: false,
            defaultValue: 0,
            comment: 'Upper tolerance in tons. Upper bound = maxLoadTon + aboveToleranceTon',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_truck', 'aboveToleranceTon')
        await queryInterface.removeColumn('tb_truck', 'belowToleranceTon')
    },
}
