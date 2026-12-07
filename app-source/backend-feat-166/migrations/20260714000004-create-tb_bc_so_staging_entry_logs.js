'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_bc_so_staging_entry_logs', {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (auto-increment)',
            },
            BcIntegrationOutboxId: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: false,
                references: {
                    model: 'tb_bc_integration_outbox',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to order-level BC integration outbox row',
            },
            OrderId: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: false,
                references: {
                    model: 'tb_order',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to local order',
            },
            OrderItemId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_order_item',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to local order item represented by this BC staging row',
            },
            externalDocumentNo: {
                type: Sequelize.STRING(35),
                allowNull: false,
                comment: 'Order-level external document no sent to BC for grouping staging rows',
            },
            blanketOrderNo: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: 'BC Blanket Sales Order No. sent to staging',
            },
            blanketOrderLineNo: {
                type: Sequelize.INTEGER,
                allowNull: false,
                comment: 'BC Blanket Sales Order Line No. sent to staging',
            },
            bcStagingId: {
                type: Sequelize.STRING(50),
                allowNull: true,
                comment: 'BC generated staging entry id returned by staging POST',
            },
            status: {
                type: Sequelize.ENUM('PENDING', 'PROCESSING', 'SUCCESS', 'FAILED'),
                allowNull: false,
                defaultValue: 'PENDING',
                comment: 'Item-level BC staging status',
            },
            attemptCount: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                comment: 'Total POST attempts for this order item staging row',
            },
            lastErrorCode: {
                type: Sequelize.STRING(100),
                allowNull: true,
                comment: 'Compact BC/internal error code from last item-level failure',
            },
            lastErrorMessage: {
                type: Sequelize.TEXT,
                allowNull: true,
                comment: 'Sanitized last item-level failure message',
            },
            postedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Timestamp when staging POST succeeded for this item',
            },
            processedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Timestamp when BC create-SO-from-staging process succeeded',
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

        await queryInterface.addIndex(
            'tb_bc_so_staging_entry_logs',
            ['BcIntegrationOutboxId', 'OrderItemId'],
            {
                unique: true,
                name: 'idx_bc_so_staging_log_outbox_order_item_unique',
            }
        );
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_bc_so_staging_entry_logs');
    },
};
