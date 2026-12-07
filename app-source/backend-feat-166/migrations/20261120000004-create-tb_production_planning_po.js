"use strict";

// Local planning foundation only. Migration execution remains owner-controlled.
module.exports = {
    /** Store local Regular/Extra PO grouping with nullable future BC references. */
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("tb_production_planning_po", {
            id: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: "Primary key (application-generated UUID v7)",
            },
            ProductionPlanningId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: { model: "tb_production_planning", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to tb_production_planning",
            },
            ProductionPlanningLaneId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                defaultValue: null,
                references: { model: "tb_production_planning_lane", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to tb_production_planning_lane",
            },
            poType: {
                type: Sequelize.ENUM("REGULAR", "EXTRA"),
                allowNull: false,
                comment: "Local PO grouping; not a BC document",
            },
            bcProdOrderNo: {
                type: Sequelize.STRING(20),
                allowNull: true,
                defaultValue: null,
                comment: "BC-assigned document number; initially null",
            },
            bcProductionOrderCreateStatus: {
                type: Sequelize.TINYINT.UNSIGNED,
                allowNull: true,
                defaultValue: null,
                comment: "Existing BC create state; null until integration",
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
            "tb_production_planning_po",
            ["ProductionPlanningId", "ProductionPlanningLaneId"],
            {
                unique: true,
                name: "idx_planning_po_lane_unique",
            },
        );
    },
    /** Remove PO headers after their dependent lines have been removed. */
    async down(queryInterface) {
        await queryInterface.dropTable("tb_production_planning_po");
    },
};
