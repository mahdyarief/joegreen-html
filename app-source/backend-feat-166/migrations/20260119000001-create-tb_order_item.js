'use strict';

/**
 * Migration: Create tb_order_item table
 * Purpose: Order line items with product snapshot
 * Relationship: N OrderItems belong to 1 Order
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_order_item', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (UUID v7)',
            },

            // Relation
            OrderId: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: false,
                references: {
                    model: 'tb_order',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
                comment: 'FK to tb_order',
            },

            // Reference (non-authoritative)
            ProductMasterId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                comment: 'Reference to tb_product_master (for traceability only)',
            },

            // Item hash for uniqueness (MD5 of ProductMasterId|lengthMm)
            itemHash: {
                type: Sequelize.CHAR(32),
                allowNull: false,
                comment: 'MD5 hash of ProductMasterId|lengthMm for uniqueness',
            },

            // Snapshot: product identity
            snapProductCode: {
                type: Sequelize.STRING(40),
                allowNull: false,
                comment: 'Snapshot of product_master.code at order time',
            },
            snapProductName: {
                type: Sequelize.STRING(150),
                allowNull: false,
                comment: 'Snapshot of product_master.name at order time',
            },
            snapDescription: {
                type: Sequelize.STRING(500),
                allowNull: true,
                comment: 'Snapshot of product_master.description at order time',
            },
            snapDisplaySpecification: {
                type: Sequelize.STRING(120),
                allowNull: true,
                comment: 'Snapshot of display specification',
            },

            // Product category
            category: {
                type: Sequelize.ENUM('PANEL', 'ACCESSORY'),
                allowNull: false,
                comment: 'Product category at order time',
            },

            // Snapshot: panel-specific data
            snapWidthMm: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: true,
                comment: 'Snapshot of panel width in mm (PANEL only)',
            },
            snapDryWeightPerM2: {
                type: Sequelize.DECIMAL(6, 2),
                allowNull: true,
                comment: 'Snapshot of dry weight per m2 in kg/m² (PANEL only)',
            },
            lengthMm: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: true,
                comment: 'Ordered panel length in mm (PANEL only, user input)',
            },

            // Snapshot: accessory-specific data
            snapUnitOfMeasure: {
                type: Sequelize.STRING(10),
                allowNull: true,
                comment: 'Snapshot of selling unit (ACCESSORY only)',
            },
            snapUnitWeightKg: {
                type: Sequelize.DECIMAL(6, 2),
                allowNull: true,
                comment: 'Snapshot of unit weight in KG (ACCESSORY only)',
            },

            // Quantity
            quantity: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: 'Ordered quantity (integer only)',
            },

            // Weight summary
            totalWeightKg: {
                type: Sequelize.DECIMAL(12, 2),
                allowNull: false,
                comment: 'Total calculated weight in KG',
            },

            // Item (future physical item)
            ItemId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                comment: 'FK to item table (generated after order_confirmed)',
            },
            itemCode: {
                type: Sequelize.STRING(40),
                allowNull: true,
                comment: 'Generated item code (after order_confirmed)',
            },

            // Timestamps
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Record creation timestamp',
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Record last update timestamp',
            },
        });

        // Unique index on OrderId + itemHash
        await queryInterface.addIndex('tb_order_item', ['OrderId', 'itemHash'], {
            unique: true,
            name: 'idx_order_item_unique',
        });

        // Index for ProductMasterId lookups
        await queryInterface.addIndex('tb_order_item', ['ProductMasterId'], {
            name: 'idx_order_item_product',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_order_item');
    },
};

