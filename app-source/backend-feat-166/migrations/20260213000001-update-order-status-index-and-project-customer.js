'use strict'

/**
 * Migration: Update order status index + add project customer index
 */
module.exports = {
  async up(queryInterface) {
    // Replace idx_order_status with composite (status, createdAt)
    await queryInterface.removeIndex('tb_order', 'idx_order_status')
    await queryInterface.addIndex('tb_order', ['status', 'createdAt'], {
      name: 'idx_order_status_created',
    })

    // Add index for project customer filter
    await queryInterface.addIndex('tb_project', ['CustomerId'], {
      name: 'idx_project_customer',
    })
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('tb_order', 'idx_order_status_created')
    await queryInterface.addIndex('tb_order', ['status'], {
      name: 'idx_order_status',
    })

    await queryInterface.removeIndex('tb_project', 'idx_project_customer')
  },
}
