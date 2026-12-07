'use strict';

/**
 * Migration: Add description column to tb_product_master
 * Purpose: Allow optional description text for products (max 500 characters)
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_product_master', 'description', {
            type: Sequelize.STRING(500),
            allowNull: true,
            comment: 'Optional product description',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_product_master', 'description');
    },
};
