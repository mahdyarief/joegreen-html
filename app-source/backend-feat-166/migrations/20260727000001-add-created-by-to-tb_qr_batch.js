'use strict'

/**
 * Migration: Add creator account reference to tb_qr_batch
 * Purpose: Display who created each QR batch in QR generator.
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_qr_batch', 'CreatedByAccountId', {
            type: Sequelize.CHAR(36),
            allowNull: true,
            comment: 'Account who created the QR batch',
        })

        await queryInterface.addConstraint('tb_qr_batch', {
            fields: ['CreatedByAccountId'],
            type: 'foreign key',
            name: 'fk_qr_batch_created_by_account',
            references: {
                table: 'tb_account',
                field: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'RESTRICT',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeConstraint(
            'tb_qr_batch',
            'fk_qr_batch_created_by_account'
        )
        await queryInterface.removeColumn('tb_qr_batch', 'CreatedByAccountId')
    },
}
