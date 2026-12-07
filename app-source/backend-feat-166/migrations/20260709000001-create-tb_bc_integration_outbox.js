'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_bc_integration_outbox', {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (auto-increment)',
            },
            flowType: {
                type: Sequelize.ENUM('SO_STAGING', 'PRODUCTION_ENTRY'),
                allowNull: false,
                comment: 'BC write flow type',
            },
            sourceType: {
                type: Sequelize.ENUM('ORDER', 'ORDER_ITEM', 'QR_BATCH', 'STOCK_MOVEMENT'),
                allowNull: false,
                comment: 'Local source entity type',
            },
            sourceId: {
                type: Sequelize.STRING(64),
                allowNull: false,
                comment: 'Local source entity id as string to support bigint and UUID ids',
            },
            idempotencyKey: {
                type: Sequelize.STRING(191),
                allowNull: false,
                comment: 'Business idempotency key for this BC flow',
            },
            requestPayload: {
                type: Sequelize.JSON,
                allowNull: false,
                comment: 'Payload to send to BC',
            },
            responsePayload: {
                type: Sequelize.JSON,
                allowNull: true,
                comment: 'Last successful or failed BC response payload snapshot',
            },
            status: {
                type: Sequelize.ENUM('PENDING', 'PROCESSING', 'SUCCESS', 'FAILED', 'RETRY_SCHEDULED', 'CANCELLED'),
                allowNull: false,
                defaultValue: 'PENDING',
                comment: 'Outbox processing status',
            },
            attemptCount: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                comment: 'Total processing attempts for this outbox row',
            },
            nextRetryAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Next retry timestamp for retry-scheduled rows',
            },
            lastErrorCode: {
                type: Sequelize.STRING(100),
                allowNull: true,
                comment: 'Compact BC/internal error code from last failure',
            },
            lastErrorMessage: {
                type: Sequelize.TEXT,
                allowNull: true,
                comment: 'Sanitized last failure message',
            },
            bcDocumentNo: {
                type: Sequelize.STRING(50),
                allowNull: true,
                comment: 'BC document number when available',
            },
            bcEntryNo: {
                type: Sequelize.STRING(50),
                allowNull: true,
                comment: 'BC entry number when available',
            },
            processedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Timestamp when processing reached a final successful state',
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
        });

        await queryInterface.addIndex('tb_bc_integration_outbox', ['flowType', 'idempotencyKey'], {
            unique: true,
            name: 'idx_bc_outbox_flow_idempotency_unique',
        });

        await queryInterface.addIndex('tb_bc_integration_outbox', ['status', 'nextRetryAt'], {
            name: 'idx_bc_outbox_status_next_retry',
        });

        await queryInterface.addIndex('tb_bc_integration_outbox', ['sourceType', 'sourceId'], {
            name: 'idx_bc_outbox_source',
        });

        await queryInterface.addIndex('tb_bc_integration_outbox', ['createdAt'], {
            name: 'idx_bc_outbox_created_at',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_bc_integration_outbox');
    },
};

