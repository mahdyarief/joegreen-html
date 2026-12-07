"use strict";

// Local planning foundation only. Migration execution remains owner-controlled.
module.exports = {
    /** Store one physical bundle per row and enforce uniqueness of issued planning codes. */
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("tb_production_planning_bundle", {
            id: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: "Primary key (application-generated UUID v7)",
            },
            ProductionPlanningPoLineId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: "tb_production_planning_po_line",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to tb_production_planning_po_line",
            },
            bundleCode: {
                type: Sequelize.STRING(40),
                allowNull: true,
                defaultValue: null,
                comment: "Issued planning bundle code; null in Draft",
            },
            piecesCount: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "PCS of one whole physical bundle",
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
            "tb_production_planning_bundle",
            ["bundleCode"],
            {
                unique: true,
                name: "idx_planning_bundle_code_unique",
            },
        );
    },
    /** Remove the bundle leaf table before dropping its owning allocations. */
    async down(queryInterface) {
        await queryInterface.dropTable("tb_production_planning_bundle");
    },
};
