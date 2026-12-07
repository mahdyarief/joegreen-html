"use strict";

// Yard foundation: tb_yard_candidate. Migration execution remains owner-controlled.
module.exports = {
    /** Create the worker-owned candidate catalog with one identity per Yard code. */
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("tb_yard_candidate", {
            id: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: "Primary key (application-generated UUID v7)",
            },
            code: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: "Unique Yard candidate code",
            },
            suggestedName: {
                type: Sequelize.STRING(100),
                allowNull: false,
                comment: "BC representative label; fallback to Yard code",
            },
            availableLaneCount: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                comment: "Current available eligible Lane count",
            },
            membershipVersion: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 1,
                comment: "Membership and availability conflict version",
            },
            lastSyncedAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: "Last successfully published candidate refresh",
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
        await queryInterface.addIndex("tb_yard_candidate", ["code"], {
            unique: true,
            name: "idx_tb_yard_candidate_code_unique",
        });
    },

    /** Remove the candidate catalog after its dependent tables and foreign keys are removed. */
    async down(queryInterface) {
        await queryInterface.dropTable("tb_yard_candidate");
    },
};
