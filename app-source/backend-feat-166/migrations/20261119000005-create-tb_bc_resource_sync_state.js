"use strict";

// Yard foundation: tb_bc_resource_sync_state. Migration execution remains owner-controlled.
module.exports = {
    /** Create a publication control row structure keyed by BC target. */
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("tb_bc_resource_sync_state", {
            id: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: "Primary key (application-generated UUID v7)",
            },
            tenantId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                comment: "Server-configured BC tenant UUID",
            },
            environment: {
                type: Sequelize.STRING(100),
                allowNull: false,
                comment: "Server-configured BC environment",
            },
            companyId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                comment: "Server-configured BC Production company UUID",
            },
            snapshotVersion: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                comment: "Successfully published Resource snapshot version",
            },
            LastPublishedRunId: {
                type: Sequelize.BIGINT.UNSIGNED,
                allowNull: true,
                defaultValue: null,
                references: { model: "tb_bc_integration_runs", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to last successfully published integration run",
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
            "tb_bc_resource_sync_state",
            ["tenantId", "environment", "companyId"],
            { unique: true, name: "idx_bc_resource_sync_state_target_unique" },
        );
    },

    /** Remove the Resource publication state table. */
    async down(queryInterface) {
        await queryInterface.dropTable("tb_bc_resource_sync_state");
    },
};
