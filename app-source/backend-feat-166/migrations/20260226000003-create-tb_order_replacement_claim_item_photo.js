'use strict';

/**
 * Migration: Create tb_order_replacement_claim_item_photo table
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_order_replacement_claim_item_photo', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (UUID v7)',
            },
            OrderReplacementClaimItemId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_order_replacement_claim_item',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to tb_order_replacement_claim_item',
            },
            UploadId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                references: {
                    model: 'tb_upload',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL',
                comment: 'FK to tb_upload',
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
            'tb_order_replacement_claim_item_photo',
            ['OrderReplacementClaimItemId', 'UploadId'],
            {
                unique: true,
                name: 'idx_order_replacement_claim_item_photo_unique',
            }
        )
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_order_replacement_claim_item_photo')
    },
}
