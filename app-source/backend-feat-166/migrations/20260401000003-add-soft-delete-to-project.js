'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_project', 'deletedAt', {
            type: Sequelize.DATE,
            allowNull: true,
            comment: 'Soft delete timestamp',
        })

        await queryInterface.addIndex('tb_project', ['deletedAt'], {
            name: 'idx_project_deleted_at',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('tb_project', 'idx_project_deleted_at')
        await queryInterface.removeColumn('tb_project', 'deletedAt')
    },
}
