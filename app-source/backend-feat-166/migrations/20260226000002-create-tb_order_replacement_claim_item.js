'use strict';

/**
 * Migration: Create tb_order_replacement_claim_item table
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_order_replacement_claim_item', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (UUID v7)',
            },
            OrderReplacementClaimId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_order_replacement_claim',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to tb_order_replacement_claim',
            },
            OrderItemId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_order_item',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'FK to tb_order_item',
            },
            claimQty: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: 'Claim quantity',
            },
            displayOrder: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: 'Input order index within the claim (1-based)',
            },
            reason: {
                type: Sequelize.STRING(500),
                allowNull: true,
                comment: 'Optional item reason',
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

        await queryInterface.addIndex(
            'tb_order_replacement_claim_item',
            ['OrderReplacementClaimId', 'displayOrder'],
            {
                unique: true,
                name: 'idx_order_replacement_claim_item_claim_display_order_unique',
            }
        )
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_order_replacement_claim_item')
    },
}
