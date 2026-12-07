"use strict";

// Local planning foundation only. Migration execution remains owner-controlled.
module.exports = {
    /** Preserve each source's SO/Product provenance and accepted technical snapshots. */
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("tb_production_planning_source", {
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
            sourceType: {
                type: Sequelize.ENUM("SO", "WITHOUT_SO", "EXTRA"),
                allowNull: false,
                comment: "Demand ownership",
            },
            OrderId: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: true,
                defaultValue: null,
                references: { model: "tb_order", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to tb_order",
            },
            OrderItemId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                defaultValue: null,
                references: { model: "tb_order_item", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to tb_order_item",
            },
            ProductMasterId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: { model: "tb_product_master", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to tb_product_master",
            },
            productCodeSnapshot: {
                type: Sequelize.STRING(40),
                allowNull: false,
                comment: "Saved product code",
            },
            itemCodeSnapshot: {
                type: Sequelize.STRING(40),
                allowNull: false,
                comment: "Saved nonblank item code",
            },
            productNameSnapshot: {
                type: Sequelize.STRING(150),
                allowNull: false,
                comment: "Saved product label",
            },
            lengthMm: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Panel length in integer mm",
            },
            plannedQty: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Selected source PCS in this plan",
            },
            thicknessMm: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Saved regular grouping thickness",
            },
            diameterMm: {
                type: Sequelize.TINYINT.UNSIGNED,
                allowNull: false,
                comment: "Saved grouping diameter; zero valid",
            },
            minPcsPerBundle: {
                type: Sequelize.TINYINT.UNSIGNED,
                allowNull: true,
                defaultValue: null,
                comment: "Regular target minimum; null for Extra",
            },
            maxPcsPerBundle: {
                type: Sequelize.TINYINT.UNSIGNED,
                allowNull: true,
                defaultValue: null,
                comment: "Regular PCS limit; null for Extra",
            },
            widthMm: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: true,
                defaultValue: null,
                comment: "Saved volume input width",
            },
            dryWeightPerM2: {
                type: Sequelize.DECIMAL(6, 2),
                allowNull: true,
                defaultValue: null,
                comment: "Exact saved dry-weight input per square meter",
            },
            densityUsedKgPerM3: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Confirmed density or labeled estimate",
            },
            isDensityEstimated: {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                comment: "True only when using estimated density",
            },
            concreteVolumeM3: {
                type: Sequelize.DECIMAL(16, 6),
                allowNull: true,
                defaultValue: null,
                comment: "Source volume normalized HALF_UP to six decimals",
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
            "tb_production_planning_source",
            ["ProductionPlanningId", "OrderItemId"],
            {
                unique: true,
                name: "idx_planning_source_order_item_unique",
            },
        );
    },
    /** Remove source storage after dependent PO allocations have been removed. */
    async down(queryInterface) {
        await queryInterface.dropTable("tb_production_planning_source");
    },
};
