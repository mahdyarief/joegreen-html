"use strict";

// Owner-run only. Numeric defaults do not initialize historical planning facts.
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn(
            "tb_production_planning_bundle",
            "status",
            {
                type: Sequelize.ENUM(
                    "QR_GENERATED",
                    "IN_STOCK",
                    "STOCK_OUT",
                    "INVALID",
                ),
                allowNull: true,
                comment:
                    "Operational eligibility; QR_GENERATED does not prove image generation",
                defaultValue: null,
            },
        );
        await queryInterface.addColumn(
            "tb_production_planning_bundle",
            "FileId",
            {
                type: Sequelize.CHAR(36),
                allowNull: true,
                comment: "Future bundle QR image artifact",
                defaultValue: null,
                references: { model: "tb_upload", key: "id" },
                onDelete: "SET NULL",
                onUpdate: "CASCADE",
            },
        );
        await queryInterface.addColumn(
            "tb_production_planning_bundle",
            "stockInGapAt",
            {
                type: Sequelize.DATE,
                allowNull: true,
                comment:
                    "UTC committed Validate gap timestamp; not set for previously stocked bundles",
                defaultValue: null,
            },
        );
        await queryInterface.changeColumn(
            "tb_production_planning_bundle",
            "bundleCode",
            {
                type: Sequelize.STRING(52),
                allowNull: true,
                comment: "Issued planning bundle code; null in Draft",
                defaultValue: null,
            },
        );
    },
    async down(queryInterface, Sequelize) {
        const [rows] = await queryInterface.sequelize.query(
            "SELECT id FROM tb_production_planning_bundle WHERE CHAR_LENGTH(bundleCode) > 40 LIMIT 1",
        );
        if (rows.length)
            throw new Error(
                "Cannot shrink bundleCode: issued codes exceed 40 characters. Owner data disposition required.",
            );
        await queryInterface.changeColumn(
            "tb_production_planning_bundle",
            "bundleCode",
            {
                type: Sequelize.STRING(40),
                allowNull: true,
                comment: "Issued planning bundle code; null in Draft",
                defaultValue: null,
            },
        );
        await queryInterface.removeColumn(
            "tb_production_planning_bundle",
            "stockInGapAt",
        );
        await queryInterface.removeColumn(
            "tb_production_planning_bundle",
            "FileId",
        );
        await queryInterface.removeColumn(
            "tb_production_planning_bundle",
            "status",
        );
    },
};
