import { createRequire } from "node:module";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DataTypes } from "sequelize";

const migration = createRequire(import.meta.url)(
    "../../../migrations/20261125000002-alter-tb_production_planning_lane-inventory-foundation.js",
);
const table = "tb_production_planning_lane";
const qi = {
    describeTable: vi.fn(),
    addColumn: vi.fn(),
    addConstraint: vi.fn(),
    getForeignKeyReferencesForTable: vi.fn(),
};
beforeEach(() => {
    vi.resetAllMocks();
    qi.describeTable.mockResolvedValue({});
    qi.getForeignKeyReferencesForTable.mockResolvedValue([]);
});
describe("Planning inventory Lane migration recovery", () => {
    it("uses a short explicit validator FK while preserving its delete/update actions", async () => {
        await migration.up(qi, DataTypes);
        expect(qi.addColumn).toHaveBeenCalledTimes(12);
        const validator = qi.addColumn.mock.calls.find(
            ([, field]) => field === "StockInValidatedByAccountId",
        )!;
        expect(validator[2]).not.toHaveProperty("references");
        expect(qi.addConstraint).toHaveBeenCalledWith(table, {
            fields: ["StockInValidatedByAccountId"],
            type: "foreign key",
            name: "fk_pp_lane_stock_in_validator",
            references: { table: "tb_account", field: "id" },
            onDelete: "RESTRICT",
            onUpdate: "CASCADE",
        });
    });
    it("resumes after the six successful ALTERs preceding the owner-reported failure", async () => {
        qi.describeTable.mockResolvedValue({
            plannedBundles: {
                type: "INT UNSIGNED",
                allowNull: false,
                defaultValue: "0",
            },
            plannedPcs: {
                type: "BIGINT UNSIGNED",
                allowNull: false,
                defaultValue: "0",
            },
            stockInBundles: {
                type: "INT(10) UNSIGNED",
                allowNull: false,
                defaultValue: 0,
            },
            stockInPcs: {
                type: "BIGINT(20) UNSIGNED",
                allowNull: false,
                defaultValue: 0,
            },
            reportStatus: {
                type: "ENUM('ON_CHECKING','COMPLETED','NOT_COMPLETED')",
                allowNull: true,
                defaultValue: null,
            },
            stockInValidatedAt: {
                type: "DATETIME",
                allowNull: true,
                defaultValue: null,
            },
        });
        await migration.up(qi, DataTypes);
        expect(qi.addColumn).toHaveBeenCalledTimes(6);
        expect(qi.addColumn.mock.calls[0][1]).toBe(
            "StockInValidatedByAccountId",
        );
        expect(qi.addConstraint).toHaveBeenCalledTimes(1);
    });
    it("stops on incompatible retained columns before adding anything", async () => {
        qi.describeTable.mockResolvedValue({
            plannedBundles: {
                type: "VARCHAR(20)",
                allowNull: false,
                defaultValue: "0",
            },
        });
        await expect(migration.up(qi, DataTypes)).rejects.toThrow(
            "unexpected definition",
        );
        expect(qi.addColumn).not.toHaveBeenCalled();
        expect(qi.addConstraint).not.toHaveBeenCalled();
    });
    it("does not add a duplicate validator constraint after a later interrupted ALTER", async () => {
        qi.getForeignKeyReferencesForTable.mockResolvedValue([
            {
                constraintName: "fk_pp_lane_stock_in_validator",
                columnName: "StockInValidatedByAccountId",
                referencedTableName: "tb_account",
                referencedColumnName: "id",
            },
        ]);
        await migration.up(qi, DataTypes);
        expect(qi.addConstraint).not.toHaveBeenCalled();
    });
});
