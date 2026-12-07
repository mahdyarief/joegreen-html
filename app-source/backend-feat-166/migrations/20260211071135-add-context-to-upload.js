'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('tb_upload', 'context', {
      type: Sequelize.STRING(50),
      allowNull: true,
      defaultValue: null,
      after: 'contentType',
      comment: 'Upload context (e.g. order:delivery-order)'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('tb_upload', 'context');
  }
};
