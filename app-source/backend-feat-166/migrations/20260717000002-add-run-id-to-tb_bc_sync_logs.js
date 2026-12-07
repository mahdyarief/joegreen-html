'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_bc_sync_logs', 'BcIntegrationRunId', {
            type: Sequelize.BIGINT.UNSIGNED,
            allowNull: true,
            comment: 'Nullable run-level BC integration log reference for precise detail lookup',
        });

        await queryInterface.addIndex('tb_bc_sync_logs', ['BcIntegrationRunId'], {
            name: 'idx_tb_bc_sync_logs_run_id',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('tb_bc_sync_logs', 'idx_tb_bc_sync_logs_run_id');
        await queryInterface.removeColumn('tb_bc_sync_logs', 'BcIntegrationRunId');
    },
};
