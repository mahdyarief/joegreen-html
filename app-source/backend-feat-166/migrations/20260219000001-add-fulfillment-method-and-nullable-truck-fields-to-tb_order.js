'use strict'

/**
 * Migration: Add fulfillment method and allow nullable truck fields on orders
 * Purpose: Support SELF_COLLECTION orders that do not require truck data
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_order', 'fulfillmentMethod', {
            type: Sequelize.ENUM('DELIVERY', 'SELF_COLLECTION'),
            allowNull: false,
            defaultValue: 'DELIVERY',
            comment: 'Order fulfillment method',
        })

        // Defensive backfill for existing records
        await queryInterface.sequelize.query(
            "UPDATE tb_order SET fulfillmentMethod = 'DELIVERY' WHERE fulfillmentMethod IS NULL"
        )

        await queryInterface.changeColumn('tb_order', 'TruckId', {
            type: Sequelize.CHAR(36),
            allowNull: true,
            comment: 'FK to tb_truck (nullable for self-collection)',
        })

        await queryInterface.changeColumn('tb_order', 'truckCount', {
            type: Sequelize.TINYINT.UNSIGNED,
            allowNull: true,
            defaultValue: 1,
            comment: 'Number of trucks for delivery orders',
        })

        await queryInterface.changeColumn('tb_order', 'truckSize', {
            type: Sequelize.ENUM('UNDERLOAD', 'MEDIUM', 'LARGE'),
            allowNull: true,
            defaultValue: 'UNDERLOAD',
            comment: 'Truck size snapshot at order time (nullable for self-collection)',
        })

        await queryInterface.changeColumn('tb_order', 'truckMaxLoadTon', {
            type: Sequelize.DECIMAL(5, 2),
            allowNull: true,
            comment: 'Truck max load snapshot in ton (nullable for self-collection)',
        })

        await queryInterface.changeColumn('tb_order', 'lorryCrane', {
            type: Sequelize.BOOLEAN,
            allowNull: true,
            defaultValue: false,
            comment: 'Whether lorry crane is required (delivery only)',
        })

        await queryInterface.addIndex('tb_order', ['fulfillmentMethod'], {
            name: 'idx_order_fulfillment_method',
        })
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.removeIndex('tb_order', 'idx_order_fulfillment_method')

        await queryInterface.changeColumn('tb_order', 'lorryCrane', {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: false,
            comment: 'Whether lorry crane is required',
        })

        await queryInterface.changeColumn('tb_order', 'truckMaxLoadTon', {
            type: Sequelize.DECIMAL(5, 2),
            allowNull: false,
            comment: 'Snapshot of tb_truck.maxLoadTon (ton)',
        })

        await queryInterface.changeColumn('tb_order', 'truckSize', {
            type: Sequelize.ENUM('UNDERLOAD', 'MEDIUM', 'LARGE'),
            allowNull: false,
            defaultValue: 'UNDERLOAD',
            comment: 'Snapshot of tb_truck.size at order creation',
        })

        await queryInterface.changeColumn('tb_order', 'truckCount', {
            type: Sequelize.TINYINT.UNSIGNED,
            allowNull: false,
            defaultValue: 1,
            comment: 'Number of trucks for this order (2026-02-05 change)',
        })

        await queryInterface.changeColumn('tb_order', 'TruckId', {
            type: Sequelize.CHAR(36),
            allowNull: false,
            comment: 'FK to tb_truck',
        })

        await queryInterface.removeColumn('tb_order', 'fulfillmentMethod')
    },
}
