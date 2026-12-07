"use strict";

/**
 * Migration: Add isFulfilled to tb_order
 * Note: Client adjustment without ON_DELIVERY/DELIVERED flow (2026/02/04)
 * Purpose: Flag order completion once all PANEL items are fulfilled
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("tb_order", "isFulfilled", {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: "Order fulfillment flag (true when all panel items fulfilled)",
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("tb_order", "isFulfilled");
  },
};
