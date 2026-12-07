import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lookupPlanningInventoryBundleUseCase as lookup } from "../../../../src/usecases/inventoryMovement/LookupPlanningInventoryBundleUseCase";
import { listInventoryMovementsUseCase as history } from "../../../../src/usecases/inventoryMovement/ListInventoryMovementsUseCase";
import logger from "../../../../src/telemetry/logger";

vi.mock("../../../../src/telemetry/logger", () => ({
    default: { error: vi.fn() },
}));
const id = "019a3210-0000-7000-8000-000000000001";
const bundle = () => ({
    id,
    bundleCode: "PANEL-A-1000-261125",
    piecesCount: "8",
    status: "QR_GENERATED",
    lineId: id,
    poId: id,
    sourceId: id,
    itemId: id,
    itemCode: "SAVED-ITEM",
    lengthMm: "3000",
    productMasterId: id,
    productCode: "SAVED-CODE",
    productName: "Saved panel",
    category: "PANEL",
    displaySpecification: null,
    unitOfMeasure: null,
    planningId: id,
    planningCode: "PP-2611-00001",
    planningStatus: "PROCESSED",
    laneId: id,
    laneCode: "SAVED-LANE",
    bcProdOrderNo: null,
});
const movement = () => ({
    id: "101",
    movementCode: "MV-2611-00001",
    ItemId: id,
    movementType: "IN",
    qty: "8",
    qtyBefore: "10",
    qtyAfter: "18",
    refType: "PRODUCTION_PLANNING",
    refId: id,
    refCode: "PP-2611-00001",
    createdAt: "2026-11-25 03:00:00",
    actorId: null,
    actorName: null,
});
const query = vi.fn();
beforeEach(() => {
    vi.clearAllMocks();
    query.mockReset();
    vi.stubGlobal("DB_PRIMARY", { sequelize: { query } });
});
afterEach(() => vi.unstubAllGlobals());

describe("Planning inventory lookup", () => {
    it.each(["QR_GENERATED", "IN_STOCK", "STOCK_OUT", "INVALID"])(
        "returns actual %s without requiring files or BC PO",
        async (status) => {
            query.mockResolvedValueOnce([{ ...bundle(), status }]);
            const result = await lookup.execute({
                code: " PANEL-A-1000-261125 ",
            });
            expect(result).toMatchObject({
                id,
                status,
                piecesCount: 8,
                bcProdOrderNo: null,
                Item: { id, itemCode: "SAVED-ITEM", lengthMm: 3000 },
                ProductMaster: {
                    id,
                    code: "SAVED-CODE",
                    name: "Saved panel",
                    displaySpecification: null,
                    unitOfMeasure: null,
                },
                Lane: { id, laneCode: "SAVED-LANE" },
            });
            expect(query).toHaveBeenCalledTimes(1);
            const [sql, options] = query.mock.calls[0];
            expect(sql).toContain("WHERE b.bundleCode = :code LIMIT 1");
            expect(sql).toContain("LEFT JOIN tb_production_planning_lane");
            expect(sql).toContain("po.poType = 'EXTRA'");
            expect(sql).toContain("s.sourceType = 'EXTRA'");
            expect(sql).toContain("s.sourceType IN ('SO', 'WITHOUT_SO')");
            expect(sql).not.toContain("JOIN tb_item");
            expect(sql).not.toContain("FOR UPDATE");
            expect(options).toMatchObject({
                useMaster: true,
                replacements: { code: "PANEL-A-1000-261125" },
            });
            expect(options).not.toHaveProperty("transaction");
        },
    );
    it("uses saved product identity even when optional current display metadata is absent", async () => {
        query.mockResolvedValueOnce([{ ...bundle(), category: null }]);
        expect(
            (await lookup.execute({ code: "A" })).ProductMaster,
        ).toMatchObject({ id, code: "SAVED-CODE", category: null });
    });
    it.each([
        { scenario: "missing", rows: [] },
        { scenario: "Draft", rows: [{ ...bundle(), planningStatus: "DRAFT" }] },
    ])(
        "returns 404 for $scenario",
        async ({ rows }) => {
            query.mockResolvedValueOnce(rows);
            await expect(lookup.execute({ code: "A" })).rejects.toMatchObject({
                num: 404,
            });
            expect(query).toHaveBeenCalledTimes(1);
            expect(logger.error).not.toHaveBeenCalled();
        },
    );
    it.each([
        "lineId",
        "poId",
        "sourceId",
        "itemId",
        "planningId",
        "laneId",
        "status",
    ])(
        "rejects incomplete %s safely and logs only diagnostic identity",
        async (field) => {
            query.mockResolvedValueOnce([{ ...bundle(), [field]: null }]);
            await expect(lookup.execute({ code: "A" })).rejects.toMatchObject({
                num: 500,
            });
            expect(logger.error).toHaveBeenCalledWith(
                expect.any(String),
                expect.objectContaining({ bundleId: id }),
            );
            expect(query).toHaveBeenCalledTimes(1);
        },
    );
    it("rejects invalid input with 400 before any query", async () => {
        await expect(lookup.execute({ code: " " })).rejects.toMatchObject({
            num: 400,
        });
        expect(query).not.toHaveBeenCalled();
    });
});

describe("Item-scoped new ledger history", () => {
    it("maps headers only with safe numeric values, UTC timestamps and nullable creator", async () => {
        query
            .mockResolvedValueOnce([movement()])
            .mockResolvedValueOnce([{ count: "1" }]);
        expect(await history.execute({ ItemId: id })).toEqual({
            count: 1,
            page: 1,
            pageSize: 10,
            pageNum: 1,
            records: [
                {
                    id: 101,
                    movementCode: "MV-2611-00001",
                    ItemId: id,
                    movementType: "IN",
                    qty: 8,
                    qtyBefore: 10,
                    qtyAfter: 18,
                    refType: "PRODUCTION_PLANNING",
                    refId: id,
                    refCode: "PP-2611-00001",
                    createdAt: "2026-11-25T03:00:00.000Z",
                    CreatedByAccount: null,
                },
            ],
        });
        expect(query).toHaveBeenCalledTimes(2);
        expect(query.mock.calls[0][0]).toContain(
            "ORDER BY m.createdAt DESC, m.id DESC LIMIT :limit OFFSET :offset",
        );
        expect(query.mock.calls[1][0]).not.toContain("JOIN");
        for (const [sql, options] of query.mock.calls) {
            expect(options.useMaster).toBe(true);
            expect(options).not.toHaveProperty("transaction");
            expect(sql).not.toContain("tb_stock_movement");
            expect(sql).not.toContain("tb_inventory_movement_bundle");
        }
    });
    it.each(["mv-26%_!", "PP%_!"])(
        "escapes literal wildcard search %s identically for page/count",
        async (search) => {
            query
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([{ count: 0 }]);
            await history.execute({ ItemId: id, search });
            const expected = search.startsWith("mv-")
                ? "MV-26!%!_!!%"
                : "%PP!%!_!!%";
            for (const [, options] of query.mock.calls)
                expect(options.replacements.search).toBe(expected);
            expect(
                query.mock.calls[0][0]
                    .split(" WHERE ")[1]
                    .split(" ORDER BY ")[0],
            ).toBe(query.mock.calls[1][0].split(" WHERE ")[1]);
        },
    );
    it("converts display date once to UTC boundaries without wrapping the filtered column", async () => {
        query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: "0" }]);
        const result = await history.execute({
            ItemId: id,
            createdAt: "2026-11-25",
            timezone: "Asia/Singapore",
            page: "3",
            pageSize: "2",
        });
        expect(result).toMatchObject({ count: 0, pageNum: 0, page: 3 });
        expect(query.mock.calls[0][1].replacements).toMatchObject({
            startUtc: "2026-11-24 16:00:00.000",
            endUtc: "2026-11-25 15:59:59.999",
            offset: 4,
            limit: 2,
        });
        expect(query.mock.calls[0][0]).not.toContain("DATE(");
    });
    it("preserves actual count on an out-of-range page", async () => {
        query
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([{ count: "11" }]);
        expect(await history.execute({ ItemId: id, page: 9 })).toMatchObject({
            count: 11,
            pageNum: 2,
            records: [],
        });
    });
    it.each([{ id: "9007199254740992" }, { qtyAfter: "999" }, { qty: "0" }])(
        "rejects corrupt/unsafe ledger values",
        async (change) => {
            query
                .mockResolvedValueOnce([{ ...movement(), ...change }])
                .mockResolvedValueOnce([{ count: 1 }]);
            await expect(history.execute({ ItemId: id })).rejects.toMatchObject(
                { num: 500 },
            );
        },
    );
    it("requires ItemId and valid pagination before reads", async () => {
        await expect(history.execute({})).rejects.toMatchObject({ num: 422 });
        expect(query).not.toHaveBeenCalled();
    });
});
