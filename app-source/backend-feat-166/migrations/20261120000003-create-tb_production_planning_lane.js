"use strict";

// Local planning foundation only. Migration execution remains owner-controlled.
module.exports = {
    /** Store physical Resource identity and saved capacity per planning, without a booking table. */
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("tb_production_planning_lane", {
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
            BcResourceId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: { model: "tb_bc_resources", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to tb_bc_resources",
            },
            laneCodeSnapshot: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: "Saved physical Lane code",
            },
            capacityMm: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Accepted individual capacity in integer mm",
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
            "tb_production_planning_lane",
            ["ProductionPlanningId", "BcResourceId"],
            {
                unique: true,
                name: "idx_planning_lane_resource_unique",
            },
        );
    },
    /** Remove saved Lanes after their dependent PO/allocation references. */
    async down(queryInterface) {
        await queryInterface.dropTable("tb_production_planning_lane");
    },
};
