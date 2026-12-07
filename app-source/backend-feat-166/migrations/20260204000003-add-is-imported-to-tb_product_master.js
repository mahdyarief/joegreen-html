"use strict";

/**
 * Migration: Add isImported flag to tb_product_master
 * Purpose: Mark records created via one-time import
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("tb_product_master", "isImported", {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: "True if record was created via data import",
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("tb_product_master", "isImported");
  },
};
