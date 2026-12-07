'use strict';

/**
 * Migration: Create tb_order table
 * Purpose: Order header for manufacturing system
 * Relationship: 1 Order = 1 Truck, 1 Project, N Items
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_order', {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (auto-increment)',
            },

            // Business order code
            orderCode: {
                type: Sequelize.STRING(25),
                allowNull: false,
                comment: 'Order code: ORD-YY-MM-XXXXXX',
            },

            // Relations
            ProjectId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_project',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'FK to tb_project',
            },
            TruckId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_truck',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'FK to tb_truck',
            },
            CreatedByAccountId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_account',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'Account who created the order',
            },

            // Status
            status: {
                type: Sequelize.ENUM(
                    'order_created',
                    'order_rejected_by_customer',
                    'order_sent',
                    'order_rejected_by_admin',
                    'order_confirmed',
                    'on_delivery',
                    'delivered'
                ),
                allowNull: false,
                defaultValue: 'order_created',
                comment: 'Order lifecycle status',
            },

            // Truck snapshot
            truckName: {
                type: Sequelize.STRING(100),
                allowNull: false,
                comment: 'Snapshot of tb_truck.name at order creation',
            },
            truckMaxLoadTon: {
                type: Sequelize.DECIMAL(5, 2),
                allowNull: false,
                comment: 'Snapshot of tb_truck.maxLoadTon (ton)',
            },

            // Delivery option
            lorryCrane: {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                defaultValue: false,
                comment: 'Whether lorry crane is required',
            },

            // Weight summary
            totalWeightKg: {
                type: Sequelize.DECIMAL(12, 2),
                allowNull: false,
                comment: 'Total calculated order weight in KG',
            },

            // Delivery period
            deliveryStartDate: {
                type: Sequelize.DATEONLY,
                allowNull: false,
                comment: 'Requested delivery start date',
            },
            deliveryEndDate: {
                type: Sequelize.DATEONLY,
                allowNull: false,
                comment: 'Requested delivery end date',
            },

            // Shipping address
            shippingName: {
                type: Sequelize.STRING(120),
                allowNull: false,
                comment: 'Receiver / PIC name',
            },
            shippingCompany: {
                type: Sequelize.STRING(150),
                allowNull: false,
                comment: 'Receiver company name',
            },
            shippingPhone: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: 'Receiver phone number',
            },
            shippingAddress: {
                type: Sequelize.STRING(500),
                allowNull: false,
                comment: 'Full delivery address',
            },
            postalCode: {
                type: Sequelize.STRING(10),
                allowNull: false,
                comment: 'Postal code',
            },
            shippingOtherDetails: {
                type: Sequelize.TEXT,
                allowNull: true,
                comment: 'Additional shipping notes',
            },

            // Customer reference
            customerPoNumber: {
                type: Sequelize.STRING(50),
                allowNull: true,
                comment: 'Optional customer PO number',
            },

            // Delivery documents
            deliveryOrderFileId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                comment: 'FK to files table: Delivery Order (DO)',
                references: {
                    model: 'tb_upload',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL',
            },
            proofOfDeliveryFileId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                comment: 'FK to files table: Proof of Delivery (POD)',
                references: {
                    model: 'tb_upload',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL',
            },

            // Delivery completion
            proofOfDeliveryDate: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Date/time POD uploaded or delivery confirmed',
            },
            actualDeliveryDate: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Actual date/time goods received at site',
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

        // Unique index for order code
        await queryInterface.addIndex('tb_order', ['orderCode'], {
            unique: true,
            name: 'idx_order_code_unique',
        });

        // Index for status (common filter)
        await queryInterface.addIndex('tb_order', ['status'], {
            name: 'idx_order_status',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_order');
    },
};
