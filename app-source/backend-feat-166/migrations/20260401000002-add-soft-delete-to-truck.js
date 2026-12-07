'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_truck', 'deletedAt', {
            type: Sequelize.DATE,
            allowNull: true,
            comment: 'Soft delete timestamp',
        })

        await queryInterface.addIndex('tb_truck', ['deletedAt'], {
            name: 'idx_truck_deleted_at',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('tb_truck', 'idx_truck_deleted_at')
        await queryInterface.removeColumn('tb_truck', 'deletedAt')
    },
}
