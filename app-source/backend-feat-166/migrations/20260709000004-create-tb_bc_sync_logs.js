'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_bc_sync_logs', {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (auto-increment)',
            },
            entityType: {
                type: Sequelize.STRING(50),
                allowNull: false,
                comment: 'BC sync entity type, e.g. CUSTOMER',
            },
            externalKey: {
                type: Sequelize.STRING(191),
                allowNull: false,
                comment: 'External idempotency key, e.g. BC:CUSTOMER:B1',
            },
            externalNo: {
                type: Sequelize.STRING(50),
                allowNull: true,
                comment: 'Human-readable external number/code',
            },
            status: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: 'SYNCED, MERGED, CONFLICT, FAILED, or SKIPPED',
            },
            reasonCode: {
                type: Sequelize.STRING(100),
                allowNull: true,
                comment: 'Machine-readable sync result reason',
            },
            message: {
                type: Sequelize.TEXT,
                allowNull: true,
                comment: 'Sanitized human-readable sync result detail',
            },
            localEntityId: {
                type: Sequelize.STRING(64),
                allowNull: true,
                comment: 'Linked local entity id when available',
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Record creation timestamp',
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Record update timestamp',
            },
        })

        await queryInterface.addIndex('tb_bc_sync_logs', ['entityType', 'externalKey'], {
            name: 'idx_tb_bc_sync_logs_entity_external_key',
        })

        await queryInterface.addIndex('tb_bc_sync_logs', ['entityType', 'status'], {
            name: 'idx_tb_bc_sync_logs_entity_status',
        })

        await queryInterface.addIndex('tb_bc_sync_logs', ['createdAt'], {
            name: 'idx_tb_bc_sync_logs_created_at',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_bc_sync_logs')
    },
}
