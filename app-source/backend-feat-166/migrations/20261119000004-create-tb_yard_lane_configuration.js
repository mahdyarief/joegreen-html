"use strict";

// Yard foundation: tb_yard_lane_configuration. Migration execution remains owner-controlled.
module.exports = {
    /** Store one saved Lane per configuration and Resource, including retained Missing rows. */
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("tb_yard_lane_configuration", {
            id: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: "Primary key (application-generated UUID v7)",
            },
            YardConfigurationId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: { model: "tb_yard_configuration", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to Yard configuration",
            },
            BcResourceId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: { model: "tb_bc_resources", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to retained BC Resource identity",
            },
            capacityMeters: {
                type: Sequelize.DECIMAL(7, 3),
                allowNull: true,
                defaultValue: null,
                comment: "Capacity in meters; null for Missing history",
            },
            resourceAvailabilityVersion: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Resource availability version captured on Save",
            },
            resourceNameSnapshot: {
                type: Sequelize.STRING(100),
                allowNull: false,
                comment: "Saved Resource label for historical display",
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: "UTC creation timestamp",
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: "UTC update timestamp",
            },
        });
        await queryInterface.addIndex(
            "tb_yard_lane_configuration",
            ["YardConfigurationId", "BcResourceId"],
            {
                unique: true,
                name: "idx_yard_lane_configuration_resource_unique",
            },
        );
    },

    /** Remove the saved Lane table and its dependent constraints. */
    async down(queryInterface) {
        await queryInterface.dropTable("tb_yard_lane_configuration");
    },
};
