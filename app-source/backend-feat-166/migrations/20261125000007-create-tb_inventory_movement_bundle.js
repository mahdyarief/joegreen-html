"use strict";

// Owner-run only. Down destroys operational evidence; requires explicit data disposition.
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("tb_inventory_movement_bundle", {
            id: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: false,
                comment: "Auto-increment movement detail identity",
                autoIncrement: true,
                primaryKey: true,
            },
            InventoryMovementId: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: false,
                comment: "Owning inventory event",
                references: { model: "tb_inventory_movement", key: "id" },
                onDelete: "RESTRICT",
                onUpdate: "CASCADE",
            },
            ProductionPlanningBundleId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                comment: "Physical Planning Bundle identity",
                references: {
                    model: "tb_production_planning_bundle",
                    key: "id",
                },
                onDelete: "RESTRICT",
                onUpdate: "CASCADE",
            },
            piecesCount: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Positive whole PCS snapshot at movement time",
            },
            laneCodeSnapshot: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: "Saved production Lane origin, not warehouse location",
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: "UTC detail event timestamp",
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: "UTC last update timestamp",
                defaultValue: null,
            },
        });
        await queryInterface.addIndex(
            "tb_inventory_movement_bundle",
            ["InventoryMovementId", "ProductionPlanningBundleId"],
            {
                unique: true,
                name: "uq_inventory_movement_bundle",
            },
        );
    },
    async down(queryInterface) {
        await queryInterface.dropTable("tb_inventory_movement_bundle");
    },
};
