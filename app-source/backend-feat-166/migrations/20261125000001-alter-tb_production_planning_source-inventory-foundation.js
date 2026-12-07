"use strict";

// Owner-run only. Numeric defaults do not initialize historical planning facts.
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn(
            "tb_production_planning_source",
            "ItemId",
            {
                type: Sequelize.CHAR(36),
                allowNull: true,
                comment:
                    "Canonical Item identity bound at Process; null in Draft",
                defaultValue: null,
                references: { model: "tb_item", key: "id" },
                onDelete: "RESTRICT",
                onUpdate: "CASCADE",
            },
        );
    },
    async down(queryInterface, Sequelize) {
        await queryInterface.removeColumn(
            "tb_production_planning_source",
            "ItemId",
        );
    },
};
