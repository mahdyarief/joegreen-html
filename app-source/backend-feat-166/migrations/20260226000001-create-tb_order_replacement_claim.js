'use strict';

/**
 * Migration: Create tb_order_replacement_claim table
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_order_replacement_claim', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (UUID v7)',
            },
            OrderId: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: false,
                references: {
                    model: 'tb_order',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'FK to tb_order',
            },
            code: {
                type: Sequelize.STRING(40),
                allowNull: true,
                comment: 'Generated replacement claim code (RPLC-{orderCode}-{n})',
            },
            status: {
                type: Sequelize.ENUM('SUBMITTED', 'APPROVED', 'REJECTED'),
                allowNull: false,
                defaultValue: 'SUBMITTED',
                comment: 'Replacement claim status',
            },
            CreatedByAccountId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_account',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'Account who created the claim',
            },
            ReviewedByAccountId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                references: {
                    model: 'tb_account',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'Account who reviewed the claim',
            },
            reviewedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Approval/rejection timestamp',
            },
            rejectReason: {
                type: Sequelize.STRING(500),
                allowNull: true,
                comment: 'Rejection reason',
            },
            approvalSequence: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: true,
                comment: 'Per-order approval sequence used for code generation',
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Record creation timestamp',
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Record last update timestamp',
            },
        })

        await queryInterface.addIndex('tb_order_replacement_claim', ['code'], {
            unique: true,
            name: 'idx_order_replacement_claim_code_unique',
        })
        await queryInterface.addIndex('tb_order_replacement_claim', ['status', 'createdAt'], {
            name: 'idx_order_replacement_claim_status_created',
        })
        await queryInterface.addIndex('tb_order_replacement_claim', ['OrderId', 'approvalSequence'], {
            unique: true,
            name: 'idx_order_replacement_claim_order_sequence_unique',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_order_replacement_claim')
    },
}
