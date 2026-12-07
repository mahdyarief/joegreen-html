"use strict";

// Owner-run only. Numeric defaults do not initialize historical planning facts.
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn(
            "tb_production_planning_po_line",
            "plannedBundles",
            {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment:
                    "Original whole bundle count for this Source and physical Lane",
                defaultValue: 0,
            },
        );
        await queryInterface.addColumn(
            "tb_production_planning_po_line",
            "stockInBundles",
            {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Unique allocation bundles that have reached Stock In",
                defaultValue: 0,
            },
        );
        await queryInterface.addColumn(
            "tb_production_planning_po_line",
            "stockInPcs",
            {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "PCS of allocation bundles that have reached Stock In",
                defaultValue: 0,
            },
        );
    },
    async down(queryInterface, Sequelize) {
        await queryInterface.removeColumn(
            "tb_production_planning_po_line",
            "stockInPcs",
        );
        await queryInterface.removeColumn(
            "tb_production_planning_po_line",
            "stockInBundles",
        );
        await queryInterface.removeColumn(
            "tb_production_planning_po_line",
            "plannedBundles",
        );
    },
};
