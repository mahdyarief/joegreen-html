"use strict";

// Owner-run only. Numeric defaults do not initialize historical planning facts.
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn(
            "tb_production_planning",
            "stockInBundles",
            {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Unique planning bundles that have reached Stock In",
                defaultValue: 0,
            },
        );
        await queryInterface.addColumn("tb_production_planning", "stockInPcs", {
            type: Sequelize.BIGINT.UNSIGNED,
            allowNull: false,
            comment:
                "PCS of unique planning bundles that have reached Stock In",
            defaultValue: 0,
        });
        await queryInterface.addColumn(
            "tb_production_planning",
            "completedLaneCount",
            {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Saved Lanes closed by complete first Stock In",
                defaultValue: 0,
            },
        );
        await queryInterface.addColumn(
            "tb_production_planning",
            "notCompletedLaneCount",
            {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Saved Lanes closed by irreversible gap Validate",
                defaultValue: 0,
            },
        );
        await queryInterface.addColumn(
            "tb_production_planning",
            "reportStatus",
            {
                type: Sequelize.ENUM(
                    "ON_CHECKING",
                    "FULL_STOCK_IN",
                    "PARTIAL_STOCK_IN",
                ),
                allowNull: true,
                comment: "Planning report closure status; null in Draft",
                defaultValue: null,
            },
        );
        await queryInterface.addColumn(
            "tb_production_planning",
            "stockOutBundles",
            {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Unique planning bundles that have reached Stock Out",
                defaultValue: 0,
            },
        );
    },
    async down(queryInterface, Sequelize) {
        await queryInterface.removeColumn(
            "tb_production_planning",
            "stockOutBundles",
        );
        await queryInterface.removeColumn(
            "tb_production_planning",
            "reportStatus",
        );
        await queryInterface.removeColumn(
            "tb_production_planning",
            "notCompletedLaneCount",
        );
        await queryInterface.removeColumn(
            "tb_production_planning",
            "completedLaneCount",
        );
        await queryInterface.removeColumn(
            "tb_production_planning",
            "stockInPcs",
        );
        await queryInterface.removeColumn(
            "tb_production_planning",
            "stockInBundles",
        );
    },
};
