"use strict";

// Local planning foundation only. Migration execution remains owner-controlled.
module.exports = {
    /** Preserve source quantity ownership and physical Lane origin within each local PO. */
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("tb_production_planning_po_line", {
            id: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: "Primary key (application-generated UUID v7)",
            },
            ProductionPlanningPoId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: { model: "tb_production_planning_po", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to tb_production_planning_po",
            },
            ProductionPlanningSourceId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: "tb_production_planning_source",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to tb_production_planning_source",
            },
            ProductionPlanningLaneId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: { model: "tb_production_planning_lane", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to tb_production_planning_lane",
            },
            allocatedQty: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Positive source PCS allocated to PO/physical Lane",
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: "UTC creation timestamp",
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                defaultValue: null,
                comment: "UTC last update timestamp",
            },
        });
        await queryInterface.addIndex(
            "tb_production_planning_po_line",
            ["ProductionPlanningPoId", "ProductionPlanningSourceId"],
            {
                unique: true,
                name: "idx_planning_po_line_source_unique",
            },
        );
    },
    /** Remove allocations after their physical bundle records have been removed. */
    async down(queryInterface) {
        await queryInterface.dropTable("tb_production_planning_po_line");
    },
};
