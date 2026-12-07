'use strict'

/**
 * Migration: Add composite index for order project + createdAt
 */
module.exports = {
  async up(queryInterface) {
    await queryInterface.addIndex('tb_order', ['ProjectId', 'createdAt'], {
      name: 'idx_order_project_created',
    })
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('tb_order', 'idx_order_project_created')
  },
}
