"use strict";

// Local planning foundation only. Migration execution remains owner-controlled.
module.exports = {
    /** Create local lifecycle summaries and Process replay identity before dependent tables. */
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("tb_production_planning", {
            id: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: "Primary key (application-generated UUID v7)",
            },
            code: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: "Unique monthly planning code",
            },
            status: {
                type: Sequelize.ENUM("DRAFT", "PROCESSED"),
                allowNull: false,
                defaultValue: "DRAFT",
                comment: "Local planning lifecycle",
            },
            productionDueDate: {
                type: Sequelize.DATEONLY,
                allowNull: false,
                comment: "Production date without timezone",
            },
            YardConfigurationId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: { model: "tb_yard_configuration", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to tb_yard_configuration",
            },
            yardCodeSnapshot: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: "Yard code captured on Save/Process",
            },
            sourceCategory: {
                type: Sequelize.ENUM(
                    "SALES_ORDER_ONLY",
                    "SALES_ORDER_CUSTOM",
                    "WITHOUT_SALES_ORDER",
                ),
                allowNull: false,
                comment: "Server-derived source classification",
            },
            salesOrderCount: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Distinct referenced SO count",
            },
            laneCount: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Allocated physical Lane count",
            },
            totalPcs: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: false,
                comment: "Total regular and Extra PCS",
            },
            totalBundles: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Total physical bundles",
            },
            totalLengthMm: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: false,
                comment: "Combined panel length in integer mm",
            },
            concreteVolumeM3: {
                type: Sequelize.DECIMAL(16, 6),
                allowNull: true,
                defaultValue: null,
                comment: "Normalized source volume subtotal in cubic meters",
            },
            volumeState: {
                type: Sequelize.ENUM("COMPLETE", "PARTIAL"),
                allowNull: false,
                comment: "Availability and estimate classification",
            },
            version: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 1,
                comment: "Optimistic Draft revision",
            },
            CreatedByAccountId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: { model: "tb_account", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to tb_account",
            },
            ProcessedByAccountId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                defaultValue: null,
                references: { model: "tb_account", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to tb_account",
            },
            processedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                defaultValue: null,
                comment: "UTC Process timestamp; null in Draft",
            },
            processIdempotencyKey: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                defaultValue: null,
                comment: "Committed Process UUID; null in Draft",
            },
            processRequestHash: {
                type: Sequelize.CHAR(64),
                allowNull: true,
                defaultValue: null,
                comment: "Normalized Process SHA-256 hex digest",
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
        await queryInterface.addIndex("tb_production_planning", ["code"], {
            unique: true,
            name: "idx_planning_code_unique",
        });
        await queryInterface.addIndex(
            "tb_production_planning",
            ["processIdempotencyKey"],
            {
                unique: true,
                name: "idx_planning_processIdempotencyKey_unique",
            },
        );
    },
    /** Remove the header only after dependent planning tables have been removed. */
    async down(queryInterface) {
        await queryInterface.dropTable("tb_production_planning");
    },
};
