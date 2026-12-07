'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_bc_integration_runs', {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (auto-increment)',
            },
            direction: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: 'Integration direction, e.g. BC_TO_EORDERING or EORDERING_TO_BC',
            },
            domain: {
                type: Sequelize.STRING(50),
                allowNull: false,
                comment: 'Business domain being synchronized, e.g. CUSTOMER, ITEM, SO_STAGING',
            },
            action: {
                type: Sequelize.STRING(50),
                allowNull: false,
                comment: 'Run action, e.g. PULL, IMPORT, PUSH',
            },
            triggerType: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: 'Run trigger source, e.g. MANUAL, SCHEDULED, EVENT, RETRY',
            },
            status: {
                type: Sequelize.STRING(20),
                allowNull: false,
                defaultValue: 'PENDING',
                comment: 'Run status for Log Center list/detail',
            },
            sourceType: {
                type: Sequelize.STRING(50),
                allowNull: true,
                comment: 'Optional local source type, e.g. ORDER',
            },
            sourceId: {
                type: Sequelize.STRING(64),
                allowNull: true,
                comment: 'Optional local source id as string to support bigint and UUID ids',
            },
            referenceType: {
                type: Sequelize.STRING(50),
                allowNull: true,
                comment: 'Optional technical reference type, e.g. OUTBOX',
            },
            referenceId: {
                type: Sequelize.STRING(64),
                allowNull: true,
                comment: 'Optional technical reference id, e.g. outbox id',
            },
            queueName: {
                type: Sequelize.STRING(100),
                allowNull: true,
                comment: 'BullMQ queue name when this run is backed by a queue job',
            },
            queueJobId: {
                type: Sequelize.STRING(191),
                allowNull: true,
                comment: 'BullMQ job id when available',
            },
            startedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Timestamp when processing started',
            },
            finishedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Timestamp when processing reached a terminal status',
            },
            totalCount: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                comment: 'Total items considered by this run',
            },
            successCount: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                comment: 'Items successfully processed by this run',
            },
            failedCount: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                comment: 'Items that failed in this run',
            },
            skippedCount: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                comment: 'Items intentionally skipped by this run',
            },
            retryable: {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                defaultValue: false,
                comment: 'Whether this run can be retried from Log Center',
            },
            retryCount: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                comment: 'Number of retry attempts represented by this run',
            },
            lastErrorCode: {
                type: Sequelize.STRING(100),
                allowNull: true,
                comment: 'Compact machine-readable last error code',
            },
            lastErrorMessage: {
                type: Sequelize.TEXT,
                allowNull: true,
                comment: 'Sanitized human-readable last error message',
            },
            context: {
                type: Sequelize.JSON,
                allowNull: true,
                comment: 'Small retry metadata only; do not store raw BC payloads',
            },
            createdBy: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                comment: 'Account id that manually triggered this run when available',
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
                comment: 'Record creation timestamp',
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
                comment: 'Record update timestamp',
            },
        });

        await queryInterface.addIndex('tb_bc_integration_runs', ['createdAt'], {
            name: 'idx_bc_integration_runs_created_at',
        });

        await queryInterface.addIndex('tb_bc_integration_runs', ['status', 'createdAt'], {
            name: 'idx_bc_integration_runs_status_created_at',
        });

        await queryInterface.addIndex('tb_bc_integration_runs', ['domain', 'createdAt'], {
            name: 'idx_bc_integration_runs_domain_created_at',
        });

        await queryInterface.addIndex('tb_bc_integration_runs', ['action', 'createdAt'], {
            name: 'idx_bc_integration_runs_action_created_at',
        });

        await queryInterface.addIndex('tb_bc_integration_runs', ['referenceType', 'referenceId'], {
            name: 'idx_bc_integration_runs_reference',
        });

        await queryInterface.addIndex('tb_bc_integration_runs', ['sourceType', 'sourceId'], {
            name: 'idx_bc_integration_runs_source',
        });

        await queryInterface.addIndex('tb_bc_integration_runs', ['queueName', 'queueJobId'], {
            name: 'idx_bc_integration_runs_queue',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_bc_integration_runs');
    },
};
