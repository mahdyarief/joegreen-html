"use strict";

// Owner-run only. Down destroys operational evidence; requires explicit data disposition.
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("tb_inventory_movement", {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: false,
                comment: "Auto-increment inventory movement identity",
                autoIncrement: true,
                primaryKey: true,
            },
            movementCode: {
                type: Sequelize.STRING(30),
                allowNull: false,
                comment: "Monthly MV movement code",
                unique: true,
            },
            ItemId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                comment: "Item whose physical balance changed",
                references: { model: "tb_item", key: "id" },
                onDelete: "RESTRICT",
                onUpdate: "CASCADE",
            },
            CreatedByAccountId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                comment: "Authenticated movement actor",
                references: { model: "tb_account", key: "id" },
                onDelete: "RESTRICT",
                onUpdate: "CASCADE",
            },
            movementType: {
                type: Sequelize.ENUM("IN", "OUT"),
                allowNull: false,
                comment: "Physical movement direction",
            },
            qty: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Positive whole PCS moved; equals detail PCS sum",
            },
            qtyBefore: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Item balance before this event",
            },
            qtyAfter: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Item balance after this event",
            },
            refType: {
                type: Sequelize.ENUM("PRODUCTION_PLANNING", "ADJUSTMENT"),
                allowNull: false,
                comment: "Reference type; Adjustment writer deferred",
            },
            refId: {
                type: Sequelize.STRING(36),
                allowNull: false,
                comment: "Server-validated polymorphic reference identity",
            },
            refCode: {
                type: Sequelize.STRING(50),
                allowNull: false,
                comment: "Immutable source code snapshot",
            },
            UndoOfInventoryMovementId: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: true,
                comment: "Future one-compensation link; normal movement null",
                defaultValue: null,
                references: { model: "tb_inventory_movement", key: "id" },
                onDelete: "RESTRICT",
                onUpdate: "RESTRICT",
                unique: true,
            },
            undoReasonCode: {
                type: Sequelize.STRING(32),
                allowNull: true,
                comment: "Future Undo reason; writer deferred",
                defaultValue: null,
            },
            undoNote: {
                type: Sequelize.STRING(255),
                allowNull: true,
                comment: "Future Undo note; writer deferred",
                defaultValue: null,
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: "UTC movement event timestamp",
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: "UTC last update timestamp",
                defaultValue: null,
            },
        });
    },
    async down(queryInterface) {
        await queryInterface.dropTable("tb_inventory_movement");
    },
};
