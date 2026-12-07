"use strict";

// Yard foundation: tb_yard_configuration. Migration execution remains owner-controlled.
module.exports = {
    /** Allow one admin configuration per candidate and retain its creator reference. */
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("tb_yard_configuration", {
            id: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: "Primary key (application-generated UUID v7)",
            },
            YardCandidateId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: { model: "tb_yard_candidate", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to worker-owned Yard candidate",
            },
            name: {
                type: Sequelize.STRING(150),
                allowNull: false,
                comment: "Admin-owned Yard name",
            },
            status: {
                type: Sequelize.ENUM("ACTIVE", "INACTIVE"),
                allowNull: false,
                defaultValue: "ACTIVE",
                comment: "Admin-owned local business status",
            },
            version: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 1,
                comment: "Configuration Save conflict version",
            },
            CreatedByAccountId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: { model: "tb_account", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "FK to creator account",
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
            "tb_yard_configuration",
            ["YardCandidateId"],
            {
                unique: true,
                name: "idx_tb_yard_configuration_YardCandidateId_unique",
            },
        );
    },

    /** Remove configurations after their dependent Lane table is removed. */
    async down(queryInterface) {
        await queryInterface.dropTable("tb_yard_configuration");
    },
};
