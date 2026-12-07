"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.removeColumn("tb_order", "truckName");

    await queryInterface.addColumn("tb_order", "truckSize", {
      type: Sequelize.ENUM("SMALL", "MEDIUM", "LARGE"),
      allowNull: false,
      defaultValue: "SMALL",
      comment: "Snapshot of tb_truck.size at order creation",
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn("tb_order", "truckSize");

    await queryInterface.addColumn("tb_order", "truckName", {
      type: Sequelize.STRING(100),
      allowNull: false,
      comment: "Snapshot of tb_truck.name at order creation",
    });
  },
};
