"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    // Allow both values temporarily
    await queryInterface.changeColumn("tb_truck", "size", {
      type: Sequelize.ENUM("SMALL", "UNDERLOAD", "MEDIUM", "LARGE"),
      allowNull: false,
    });

    await queryInterface.sequelize.query(
      "UPDATE tb_truck SET size = 'UNDERLOAD' WHERE size = 'SMALL'"
    );

    // Remove SMALL from enum
    await queryInterface.changeColumn("tb_truck", "size", {
      type: Sequelize.ENUM("UNDERLOAD", "MEDIUM", "LARGE"),
      allowNull: false,
    });

    // Order snapshot enum
    await queryInterface.changeColumn("tb_order", "truckSize", {
      type: Sequelize.ENUM("SMALL", "UNDERLOAD", "MEDIUM", "LARGE"),
      allowNull: false,
      defaultValue: "UNDERLOAD",
    });

    await queryInterface.sequelize.query(
      "UPDATE tb_order SET truckSize = 'UNDERLOAD' WHERE truckSize = 'SMALL'"
    );

    await queryInterface.changeColumn("tb_order", "truckSize", {
      type: Sequelize.ENUM("UNDERLOAD", "MEDIUM", "LARGE"),
      allowNull: false,
      defaultValue: "UNDERLOAD",
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn("tb_truck", "size", {
      type: Sequelize.ENUM("SMALL", "UNDERLOAD", "MEDIUM", "LARGE"),
      allowNull: false,
    });

    await queryInterface.sequelize.query(
      "UPDATE tb_truck SET size = 'SMALL' WHERE size = 'UNDERLOAD'"
    );

    await queryInterface.changeColumn("tb_truck", "size", {
      type: Sequelize.ENUM("SMALL", "MEDIUM", "LARGE"),
      allowNull: false,
    });

    await queryInterface.changeColumn("tb_order", "truckSize", {
      type: Sequelize.ENUM("SMALL", "UNDERLOAD", "MEDIUM", "LARGE"),
      allowNull: false,
      defaultValue: "SMALL",
    });

    await queryInterface.sequelize.query(
      "UPDATE tb_order SET truckSize = 'SMALL' WHERE truckSize = 'UNDERLOAD'"
    );

    await queryInterface.changeColumn("tb_order", "truckSize", {
      type: Sequelize.ENUM("SMALL", "MEDIUM", "LARGE"),
      allowNull: false,
      defaultValue: "SMALL",
    });
  },
};
