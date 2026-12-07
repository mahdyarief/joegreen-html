'use strict'

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('tb_truck', 'size', {
      type: Sequelize.ENUM('UNDERLOAD', 'STANDARD', 'MEDIUM', 'LARGE'),
      allowNull: false,
    })

    await queryInterface.sequelize.query(
      "UPDATE tb_truck SET size = 'STANDARD' WHERE size = 'UNDERLOAD'"
    )

    await queryInterface.changeColumn('tb_truck', 'size', {
      type: Sequelize.ENUM('STANDARD', 'MEDIUM', 'LARGE'),
      allowNull: false,
    })

    await queryInterface.changeColumn('tb_order', 'truckSize', {
      type: Sequelize.ENUM('UNDERLOAD', 'STANDARD', 'MEDIUM', 'LARGE'),
      allowNull: true,
      defaultValue: 'UNDERLOAD',
    })

    await queryInterface.sequelize.query(
      "UPDATE tb_order SET truckSize = 'STANDARD' WHERE truckSize = 'UNDERLOAD'"
    )

    await queryInterface.changeColumn('tb_order', 'truckSize', {
      type: Sequelize.ENUM('STANDARD', 'MEDIUM', 'LARGE'),
      allowNull: true,
      defaultValue: 'STANDARD',
    })
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('tb_truck', 'size', {
      type: Sequelize.ENUM('UNDERLOAD', 'STANDARD', 'MEDIUM', 'LARGE'),
      allowNull: false,
    })

    await queryInterface.sequelize.query(
      "UPDATE tb_truck SET size = 'UNDERLOAD' WHERE size = 'STANDARD'"
    )

    await queryInterface.changeColumn('tb_truck', 'size', {
      type: Sequelize.ENUM('UNDERLOAD', 'MEDIUM', 'LARGE'),
      allowNull: false,
    })

    await queryInterface.changeColumn('tb_order', 'truckSize', {
      type: Sequelize.ENUM('UNDERLOAD', 'STANDARD', 'MEDIUM', 'LARGE'),
      allowNull: true,
      defaultValue: 'STANDARD',
    })

    await queryInterface.sequelize.query(
      "UPDATE tb_order SET truckSize = 'UNDERLOAD' WHERE truckSize = 'STANDARD'"
    )

    await queryInterface.changeColumn('tb_order', 'truckSize', {
      type: Sequelize.ENUM('UNDERLOAD', 'MEDIUM', 'LARGE'),
      allowNull: true,
      defaultValue: 'UNDERLOAD',
    })
  },
}
