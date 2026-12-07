'use strict'

/**
 * Migration: Add creator account reference to tb_stock_movement
 * Purpose: Record the authenticated account that created each stock movement.
 */
module.exports = {
    /** Add the nullable creator reference without rewriting historical rows. */
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_stock_movement', 'CreatedByAccountId', {
            type: Sequelize.CHAR(36),
            allowNull: true,
            comment: 'Account who created the stock movement; null for historical rows',
        })

        await queryInterface.addIndex('tb_stock_movement', ['CreatedByAccountId'], {
            name: 'idx_stock_movement_created_by_account',
        })

        await queryInterface.addConstraint('tb_stock_movement', {
            fields: ['CreatedByAccountId'],
            type: 'foreign key',
            name: 'fk_stock_movement_created_by_account',
            references: {
                table: 'tb_account',
                field: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'RESTRICT',
        })
    },

    /** Remove the creator relation in reverse dependency order. */
    async down(queryInterface) {
        await queryInterface.removeConstraint(
            'tb_stock_movement',
            'fk_stock_movement_created_by_account'
        )
        await queryInterface.removeIndex(
            'tb_stock_movement',
            'idx_stock_movement_created_by_account'
        )
        await queryInterface.removeColumn('tb_stock_movement', 'CreatedByAccountId')
    },
}
