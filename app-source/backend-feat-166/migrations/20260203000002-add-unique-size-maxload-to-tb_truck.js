"use strict";

module.exports = {
  async up(queryInterface) {
    await queryInterface.addIndex("tb_truck", ["size", "maxLoadTon"], {
      unique: true,
      name: "idx_truck_size_maxload_unique",
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex(
      "tb_truck",
      "idx_truck_size_maxload_unique"
    );
  },
};
