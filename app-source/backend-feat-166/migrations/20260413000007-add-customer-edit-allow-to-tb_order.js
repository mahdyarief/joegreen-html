'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('tb_order', 'isCustomerEditAllowed', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Single-use flag to allow customer creator edit on confirmed order',
      after: 'rejectNote',
    })

    await queryInterface.addColumn('tb_order', 'customerEditAllowedByAccountId', {
      type: Sequelize.CHAR(36),
      allowNull: true,
      comment: 'Account who granted customer edit permission',
      after: 'isCustomerEditAllowed',
    })

    await queryInterface.addConstraint('tb_order', {
      fields: ['customerEditAllowedByAccountId'],
      type: 'foreign key',
      name: 'tb_order_customer_edit_allowed_by_account_fk',
      references: {
        table: 'tb_account',
        field: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    })
  },

  async down(queryInterface) {
    await queryInterface.removeConstraint(
      'tb_order',
      'tb_order_customer_edit_allowed_by_account_fk'
    )
    await queryInterface.removeColumn('tb_order', 'customerEditAllowedByAccountId')
    await queryInterface.removeColumn('tb_order', 'isCustomerEditAllowed')
  },
}
