"use strict";

const TABLE = "tb_production_planning_lane";
const VALIDATOR_FK = "fk_pp_lane_stock_in_validator";

// Owner-run only. Numeric defaults do not initialize historical planning facts.
module.exports = {
    async up(queryInterface, Sequelize) {
        // MySQL keeps completed ALTERs after a later DDL failure. Resume only
        // compatible columns; never remove data or rerun an already-added column.
        const columns = await queryInterface.describeTable(TABLE);
        const expectedTypes = {
            plannedBundles: /^INT(?:\(\d+\))? UNSIGNED$/i,
            plannedPcs: /^BIGINT(?:\(\d+\))? UNSIGNED$/i,
            stockInBundles: /^INT(?:\(\d+\))? UNSIGNED$/i,
            stockInPcs: /^BIGINT(?:\(\d+\))? UNSIGNED$/i,
            reportStatus:
                /^ENUM\('ON_CHECKING','COMPLETED','NOT_COMPLETED'\)$/i,
            stockInValidatedAt: /^DATETIME(?:\(\d+\))?$/i,
            StockInValidatedByAccountId: /^CHAR\(36\)$/i,
            stockInValidationNote: /^VARCHAR\(1000\)$/i,
            validatedGapBundles: /^INT(?:\(\d+\))? UNSIGNED$/i,
            validatedGapPcs: /^BIGINT(?:\(\d+\))? UNSIGNED$/i,
            exportStatus: /^ENUM\('PENDING','PROCESSING','READY','FAILED'\)$/i,
            ExportUploadId: /^CHAR\(36\)$/i,
        };
        const addColumn = async (table, name, definition) => {
            if (columns[name]) {
                if (
                    !expectedTypes[name].test(columns[name].type) ||
                    columns[name].allowNull !== definition.allowNull ||
                    String(columns[name].defaultValue) !==
                        String(definition.defaultValue)
                ) {
                    throw new Error(
                        `${TABLE}.${name} has an unexpected definition. Review schema drift before retrying.`,
                    );
                }
                return;
            }
            await queryInterface.addColumn(table, name, definition);
        };
        await addColumn("tb_production_planning_lane", "plannedBundles", {
            type: Sequelize.INTEGER.UNSIGNED,
            allowNull: false,
            comment: "Original planned bundles across all Source types",
            defaultValue: 0,
        });
        await addColumn("tb_production_planning_lane", "plannedPcs", {
            type: Sequelize.BIGINT.UNSIGNED,
            allowNull: false,
            comment: "Original planned PCS across all Source types",
            defaultValue: 0,
        });
        await addColumn("tb_production_planning_lane", "stockInBundles", {
            type: Sequelize.INTEGER.UNSIGNED,
            allowNull: false,
            comment: "Unique bundles that have reached Stock In",
            defaultValue: 0,
        });
        await addColumn("tb_production_planning_lane", "stockInPcs", {
            type: Sequelize.BIGINT.UNSIGNED,
            allowNull: false,
            comment: "PCS of unique bundles that have reached Stock In",
            defaultValue: 0,
        });
        await addColumn("tb_production_planning_lane", "reportStatus", {
            type: Sequelize.ENUM("ON_CHECKING", "COMPLETED", "NOT_COMPLETED"),
            allowNull: true,
            comment: "Lane closure status; null in Draft",
            defaultValue: null,
        });
        await addColumn("tb_production_planning_lane", "stockInValidatedAt", {
            type: Sequelize.DATE,
            allowNull: true,
            comment: "UTC irreversible Lane validation timestamp",
            defaultValue: null,
        });
        await addColumn(
            "tb_production_planning_lane",
            "StockInValidatedByAccountId",
            {
                type: Sequelize.CHAR(36),
                allowNull: true,
                comment: "Authenticated Lane validator",
                defaultValue: null,
            },
        );
        // addColumn's generated FK name exceeds MySQL's 64-character limit.
        const references =
            await queryInterface.getForeignKeyReferencesForTable(TABLE);
        const validatorReference = references.find(
            (reference) =>
                reference.columnName === "StockInValidatedByAccountId" ||
                reference.constraintName === VALIDATOR_FK,
        );
        if (validatorReference) {
            if (
                validatorReference.constraintName !== VALIDATOR_FK ||
                validatorReference.columnName !==
                    "StockInValidatedByAccountId" ||
                validatorReference.referencedTableName !== "tb_account" ||
                validatorReference.referencedColumnName !== "id"
            ) {
                throw new Error(
                    `${VALIDATOR_FK} has an unexpected definition. Review schema drift before retrying.`,
                );
            }
        } else {
            await queryInterface.addConstraint(TABLE, {
                fields: ["StockInValidatedByAccountId"],
                type: "foreign key",
                name: VALIDATOR_FK,
                references: { table: "tb_account", field: "id" },
                onDelete: "RESTRICT",
                onUpdate: "CASCADE",
            });
        }
        await addColumn(
            "tb_production_planning_lane",
            "stockInValidationNote",
            {
                type: Sequelize.STRING(1000),
                allowNull: true,
                comment: "Trimmed validation note; required at Validate",
                defaultValue: null,
            },
        );
        await addColumn("tb_production_planning_lane", "validatedGapBundles", {
            type: Sequelize.INTEGER.UNSIGNED,
            allowNull: true,
            comment: "Frozen unfulfilled bundle count at Validate",
            defaultValue: null,
        });
        await addColumn("tb_production_planning_lane", "validatedGapPcs", {
            type: Sequelize.BIGINT.UNSIGNED,
            allowNull: true,
            comment: "Frozen unfulfilled PCS including non-SO gaps",
            defaultValue: null,
        });
        await addColumn("tb_production_planning_lane", "exportStatus", {
            type: Sequelize.ENUM("PENDING", "PROCESSING", "READY", "FAILED"),
            allowNull: true,
            comment:
                "Lane PDF state; null in Draft; Process sets PENDING without enqueue",
            defaultValue: null,
        });
        await addColumn("tb_production_planning_lane", "ExportUploadId", {
            type: Sequelize.CHAR(36),
            allowNull: true,
            comment: "Future Lane PDF artifact",
            defaultValue: null,
            references: { model: "tb_upload", key: "id" },
            onDelete: "SET NULL",
            onUpdate: "CASCADE",
        });
    },
    async down(queryInterface, Sequelize) {
        await queryInterface.removeColumn(
            "tb_production_planning_lane",
            "ExportUploadId",
        );
        await queryInterface.removeColumn(
            "tb_production_planning_lane",
            "exportStatus",
        );
        await queryInterface.removeColumn(
            "tb_production_planning_lane",
            "validatedGapPcs",
        );
        await queryInterface.removeColumn(
            "tb_production_planning_lane",
            "validatedGapBundles",
        );
        await queryInterface.removeColumn(
            "tb_production_planning_lane",
            "stockInValidationNote",
        );
        await queryInterface.removeColumn(
            "tb_production_planning_lane",
            "StockInValidatedByAccountId",
        );
        await queryInterface.removeColumn(
            "tb_production_planning_lane",
            "stockInValidatedAt",
        );
        await queryInterface.removeColumn(
            "tb_production_planning_lane",
            "reportStatus",
        );
        await queryInterface.removeColumn(
            "tb_production_planning_lane",
            "stockInPcs",
        );
        await queryInterface.removeColumn(
            "tb_production_planning_lane",
            "stockInBundles",
        );
        await queryInterface.removeColumn(
            "tb_production_planning_lane",
            "plannedPcs",
        );
        await queryInterface.removeColumn(
            "tb_production_planning_lane",
            "plannedBundles",
        );
    },
};
