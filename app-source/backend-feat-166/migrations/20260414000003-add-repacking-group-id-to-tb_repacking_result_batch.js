'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_repacking_result_batch', 'RepackingGroupId', {
            type: Sequelize.BIGINT.UNSIGNED,
            allowNull: true,
            references: {
                model: 'tb_repacking_group',
                key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
            comment: 'FK to tb_repacking_group for Adjustment V2',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_repacking_result_batch', 'RepackingGroupId')
    },
}
