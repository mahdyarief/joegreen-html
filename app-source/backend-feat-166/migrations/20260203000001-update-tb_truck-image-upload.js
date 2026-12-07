"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.removeIndex("tb_truck", "idx_truck_name_unique");

    await queryInterface.removeColumn("tb_truck", "name");
    await queryInterface.removeColumn("tb_truck", "transporter");

    await queryInterface.addColumn("tb_truck", "ImageUploadId", {
      type: Sequelize.CHAR(36),
      allowNull: false,
      comment: "FK to tb_upload (truck image)",
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn("tb_truck", "ImageUploadId");

    await queryInterface.addColumn("tb_truck", "name", {
      type: Sequelize.STRING(100),
      allowNull: false,
      comment: "Truck name/identifier (UNIQUE)",
    });

    await queryInterface.addColumn("tb_truck", "transporter", {
      type: Sequelize.STRING(100),
      allowNull: false,
      comment: "Transporter company name",
    });

    await queryInterface.addIndex("tb_truck", ["name"], {
      unique: true,
      name: "idx_truck_name_unique",
    });
  },
};
