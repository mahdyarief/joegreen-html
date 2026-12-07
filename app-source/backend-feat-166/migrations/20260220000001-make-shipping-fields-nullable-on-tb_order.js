'use strict'

/**
 * Migration: Make shipping fields nullable on orders
 * Purpose: Support SELF_COLLECTION orders without shipping address details
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_order', 'shippingName', {
            type: Sequelize.STRING(120),
            allowNull: true,
        })

        await queryInterface.changeColumn('tb_order', 'shippingCompany', {
            type: Sequelize.STRING(150),
            allowNull: true,
        })

        await queryInterface.changeColumn('tb_order', 'shippingPhone', {
            type: Sequelize.STRING(30),
            allowNull: true,
        })

        await queryInterface.changeColumn('tb_order', 'shippingAddress', {
            type: Sequelize.STRING(500),
            allowNull: true,
        })

        await queryInterface.changeColumn('tb_order', 'postalCode', {
            type: Sequelize.STRING(10),
            allowNull: true,
        })
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_order', 'shippingName', {
            type: Sequelize.STRING(120),
            allowNull: false,
        })

        await queryInterface.changeColumn('tb_order', 'shippingCompany', {
            type: Sequelize.STRING(150),
            allowNull: false,
        })

        await queryInterface.changeColumn('tb_order', 'shippingPhone', {
            type: Sequelize.STRING(30),
            allowNull: false,
        })

        await queryInterface.changeColumn('tb_order', 'shippingAddress', {
            type: Sequelize.STRING(500),
            allowNull: false,
        })

        await queryInterface.changeColumn('tb_order', 'postalCode', {
            type: Sequelize.STRING(10),
            allowNull: false,
        })
    },
}

