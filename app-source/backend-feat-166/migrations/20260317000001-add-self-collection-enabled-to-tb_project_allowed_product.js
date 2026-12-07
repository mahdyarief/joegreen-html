'use strict';

/**
 * Migration: Add selfCollectionEnabled flag to project allowed products
 * Purpose: Mark which allowed ACCESSORY products support self collection per project
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_project_allowed_product', 'selfCollectionEnabled', {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: false,
            comment: 'Whether this allowed product supports self collection for the project',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_project_allowed_product', 'selfCollectionEnabled');
    },
};
