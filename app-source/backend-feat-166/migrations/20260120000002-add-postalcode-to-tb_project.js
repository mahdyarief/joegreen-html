'use strict';

/**
 * Migration: Add postalCode to tb_project
 * Purpose: Store project site postal code
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_project', 'postalCode', {
            type: Sequelize.STRING(10),
            allowNull: true,
            comment: 'Postal code for project site',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_project', 'postalCode');
    },
};
