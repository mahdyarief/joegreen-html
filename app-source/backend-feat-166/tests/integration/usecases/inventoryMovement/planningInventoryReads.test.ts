import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";
import { ROLE_ID } from "../../../../src/constants/AppConstants";
import { submitPlanningInventoryMovementUseCase as movementWriter } from "../../../../src/usecases/inventoryMovement/SubmitPlanningInventoryMovementUseCase";
import {
    listProductionPlanReportsUseCase as reports,
    getProductionPlanReportSummaryUseCase as reportSummary,
} from "../../../../src/usecases/productionPlanReport/ListProductionPlanReportsUseCase";
import { getProductionPlanReportUseCase as reportDetail } from "../../../../src/usecases/productionPlanReport/GetProductionPlanReportUseCase";
import { validateProductionPlanReportLaneUseCase as validateLane } from "../../../../src/usecases/productionPlanReport/ValidateProductionPlanReportLaneUseCase";
import { getProductionPlanningUseCase as planningDetail } from "../../../../src/usecases/productionPlanning/GetProductionPlanningUseCase";
import { listProductionPlanningsUseCase as planningList } from "../../../../src/usecases/productionPlanning/ListProductionPlanningsUseCase";
import { listProductionPlanningBundlesUseCase as planningBundles } from "../../../../src/usecases/productionPlanning/ListProductionPlanningBundlesUseCase";
import { v7 as uuidv7 } from "uuid";
import config from "../../../../src/config/AllConfig";
import { PERMISSION_CODE } from "../../../../src/constants/permissions";
import {
    createTestInternalAccount,
    createTestPanelProduct,
    createTestRole,
    assignPermissionsToRoleBulk,
} from "../../../fixtures";
import {
    createYardFixture,
    yardCreateBody,
    removeYardFixtures,
} from "../../../fixtures/yardConfiguration";
import {
    withPlanningPermission,
    removePlanningReadGraphs,
} from "../../../fixtures/productionPlanning";
import { createPlanningInventoryReadGraph } from "../../../fixtures/planningInventory";
import { createYardConfigurationUseCase } from "../../../../src/usecases/yardConfiguration/CreateYardConfigurationUseCase";
import { generateItemCode } from "../../../../src/helpers/ItemHelper";
import { lookupPlanningInventoryBundleUseCase as lookup } from "../../../../src/usecases/inventoryMovement/LookupPlanningInventoryBundleUseCase";
import { listInventoryMovementsUseCase as history } from "../../../../src/usecases/inventoryMovement/ListInventoryMovementsUseCase";

describe("Planning inventory/report reads and movements with real schema and permission boundary", () => {
    let previousRbac: boolean,
        actorId: string,
        productId: string,
        uploadId: string | null,
        yardId: string,
        itemId: string;
    let otherProductId: string,
        otherUploadId: string | null,
        otherItemId: string;
    let reader: { id: string; RoleId: string },
        denied: { id: string; RoleId: string };
    let yard: Awaited<ReturnType<typeof createYardFixture>>;
    let graph:
        | Awaited<ReturnType<typeof createPlanningInventoryReadGraph>>
        | undefined;
    const movements: Array<string | number> = [];
    const extraGraphs: string[] = [];
    beforeAll(async () => {
        previousRbac = config.env.RBAC_ENFORCEMENT;
        config.env.RBAC_ENFORCEMENT = true;
        actorId = (await createTestInternalAccount()).id;
        // Keep distinct technical codes for suite-owned masters; names do not change codes.
        const product = await createTestPanelProduct({ widthMm: 741 });
        productId = product.id;
        const savedProduct =
            (await DB_PRIMARY.ProductMaster.findByPk(productId))!;
        uploadId = savedProduct.ImageUploadId;
        const item = await DB_PRIMARY.Item.create({
            id: uuidv7(),
            ProductMasterId: productId,
            itemCode: generateItemCode(savedProduct, 2250),
            lengthMm: 2250,
            stockPcs: 100,
            externalKey: null,
        });
        itemId = item.id;
        otherProductId = (await createTestPanelProduct({ widthMm: 742 })).id;
        const otherProduct =
            (await DB_PRIMARY.ProductMaster.findByPk(otherProductId))!;
        otherUploadId = otherProduct.ImageUploadId;
        otherItemId = (
            await DB_PRIMARY.Item.create({
                id: uuidv7(),
                ProductMasterId: otherProductId,
                itemCode: generateItemCode(otherProduct, 2250),
                lengthMm: 2250,
                stockPcs: 100,
                externalKey: null,
            })
        ).id;
        yard = await createYardFixture(
            "M" + uuidv7().replace(/-/g, "").slice(-12),
            1,
        );
        yardId = (
            await createYardConfigurationUseCase.execute({
                data: yardCreateBody(yard),
                accountId: actorId,
            })
        ).id;
        const readRole = await createTestRole(),
            deniedRole = await createTestRole();
        const permission = (await DB_PRIMARY.Permission.findOne({
            where: { code: PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.READ },
        }))!;
        await assignPermissionsToRoleBulk([
            { RoleId: readRole.id, PermissionId: permission.id },
        ]);
        const reportPermission = (await DB_PRIMARY.Permission.findOne({
            where: {
                code: PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.READ,
            },
        }))!;
        await assignPermissionsToRoleBulk([
            { RoleId: readRole.id, PermissionId: reportPermission.id },
        ]);
        reader = {
            id: (await createTestInternalAccount({ RoleId: readRole.id })).id,
            RoleId: readRole.id,
        };
        denied = {
            id: (await createTestInternalAccount({ RoleId: deniedRole.id })).id,
            RoleId: deniedRole.id,
        };
    });
    beforeEach(async () => {
        graph = await createPlanningInventoryReadGraph({
            yardId,
            actorId,
            productId,
            resourceId: yard.resources[0].id,
            ItemId: itemId,
        });
    });
    afterEach(async () => {
        vi.restoreAllMocks();
        const graphIds = [...extraGraphs, ...(graph ? [graph.header.id] : [])];
        const written = graphIds.length
            ? await DB_PRIMARY.InventoryMovement.findAll({
                  where: { refType: "PRODUCTION_PLANNING", refId: graphIds },
                  attributes: ["id"],
              })
            : [];
        const owned = [...movements, ...written.map((row) => row.id)];
        if (owned.length) {
            await DB_PRIMARY.InventoryMovementBundle.destroy({
                where: { InventoryMovementId: owned },
            });
            await DB_PRIMARY.InventoryMovement.destroy({
                where: { id: owned },
            });
        }
        movements.length = 0;
        if (graphIds.length) await removePlanningReadGraphs(graphIds);
        extraGraphs.length = 0;
        graph = undefined;
        await DB_PRIMARY.Item.update(
            { stockPcs: 100 },
            { where: { id: [itemId, otherItemId] } },
        );
    });
    afterAll(async () => {
        config.env.RBAC_ENFORCEMENT = previousRbac;
        const itemIds = [itemId, otherItemId].filter(Boolean);
        const productIds = [productId, otherProductId].filter(Boolean);
        if (itemIds.length) await DB_PRIMARY.Item.destroy({ where: { id: itemIds } });
        if (yard) await removeYardFixtures([yard.candidate.id]);
        if (productIds.length) await DB_PRIMARY.ProductMaster.destroy({
            where: { id: productIds },
            force: true,
        });
        if (uploadId)
            await DB_PRIMARY.Upload.destroy({ where: { id: uploadId } });
        if (otherUploadId)
            await DB_PRIMARY.Upload.destroy({ where: { id: otherUploadId } });
        for (const actor of [reader, denied]) {
            if (!actor) continue;
            await DB_PRIMARY.Account.destroy({
                where: { id: actor.id },
                force: true,
            });
            await DB_PRIMARY.RolePermission.destroy({
                where: { RoleId: actor.RoleId },
            });
            await DB_PRIMARY.Role.destroy({
                where: { id: actor.RoleId },
                force: true,
            });
        }
        if (actorId) await DB_PRIMARY.Account.destroy({
            where: { id: actorId },
            force: true,
        });
    });
    const readHistory = (actor = reader, extra = {}) =>
        withPlanningPermission(
            PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.READ,
            actor,
            () => history.execute({ ItemId: itemId, ...extra }),
        );
    const move = (type: "IN" | "OUT", bundleIds = [graph!.bundles[0].id]) =>
        withPlanningPermission(
            type === "IN"
                ? PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_IN
                : PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_OUT,
            { id: actorId, RoleId: ROLE_ID.ADMIN },
            () =>
                movementWriter.execute({ body: { bundleIds }, actorId }, type),
        );
    const validate = (expectedStockInBundles = 1) =>
        withPlanningPermission(
            PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.VALIDATE,
            { id: actorId, RoleId: ROLE_ID.ADMIN },
            () =>
                validateLane.execute({
                    params: { id: graph!.header.id, laneId: graph!.lane.id },
                    body: {
                        note: " partial production ",
                        expectedStockInBundles,
                    },
                    actor: { id: actorId, RoleId: ROLE_ID.ADMIN },
                }),
        );

    it("validates non-SO gap once without stock/ledger changes and keeps OUT available", async () => {
        await move("IN");
        const before = (await DB_PRIMARY.Item.findByPk(itemId))!.stockPcs;
        await validate();
        expect(await graph!.lane.reload()).toMatchObject({
            reportStatus: "NOT_COMPLETED",
            validatedGapBundles: 1,
            stockInValidationNote: "partial production",
        });
        expect((await graph!.bundles[1].reload()).status).toBe("INVALID");
        expect(graph!.bundles[1].stockInGapAt?.getTime()).toBe(
            graph!.lane.stockInValidatedAt?.getTime(),
        );
        expect((await DB_PRIMARY.Item.findByPk(itemId))!.stockPcs).toBe(before);
        expect(
            await DB_PRIMARY.InventoryMovement.count({
                where: { refId: graph!.header.id },
            }),
        ).toBe(1);
        const detail = await reportDetail.execute(
            { id: graph!.header.id },
            reader,
        );
        expect(detail).toMatchObject({
            reportStatus: "PARTIAL_STOCK_IN",
            notCompletedLaneCount: 1,
            lanes: [{ returnedPcs: 0, sources: [{ returnedPcs: null }] }],
        });
        const admin = { id: actorId, RoleId: ROLE_ID.ADMIN };
        const planning = await planningDetail.execute(
            { id: graph!.header.id },
            {},
            admin,
        );
        expect(planning).toMatchObject({
            stockInBundles: 1,
            stockInPcs: 4,
            stockOutBundles: 0,
            totalBundles: 2,
            version: 1,
        });
        expect(planning.poLines[0].bundleCount).toBe(2);
        const list = await planningList.execute(
            { YardConfigurationId: yardId },
            admin,
        );
        expect(
            list.records.find((record) => record.id === graph!.header.id),
        ).toMatchObject({ stockInBundles: 1, totalBundles: 2, version: 1 });
        const bundles = await planningBundles.execute(
            { id: graph!.header.id },
            { version: 1 },
            admin,
        );
        expect(
            bundles.records.find(
                (bundle) => bundle.id === graph!.bundles[1].id,
            ),
        ).toMatchObject({
            status: "INVALID",
            stockInGapAt: expect.any(String),
        });
        expect(bundles.count).toBe(2);
        await expect(validate()).rejects.toMatchObject({
            num: 409,
            code: "PLAN_REPORT_LANE_ALREADY_VALIDATED",
        });
        expect((await move("OUT")).successCount).toBe(1);
        expect((await move("IN")).results[0]).toMatchObject({
            reason: "PLANNING_LANE_VALIDATED",
        });
    });

    it("checks no-IN/stale/completed conflicts and rolls back late validation writes", async () => {
        await expect(validate()).rejects.toMatchObject({
            code: "PLAN_REPORT_LANE_NO_STOCK_IN",
        });
        await move("IN");
        await expect(validate(2)).rejects.toMatchObject({
            code: "PLAN_REPORT_PROGRESS_CHANGED",
        });
        const update = DB_PRIMARY.ProductionPlanning.prototype.update;
        vi.spyOn(
            DB_PRIMARY.ProductionPlanning.prototype,
            "update",
        ).mockImplementationOnce(async () => {
            throw new Error("Injected header closure failure");
        });
        await expect(validate()).rejects.toThrow(
            "Injected header closure failure",
        );
        vi.restoreAllMocks();
        expect(DB_PRIMARY.ProductionPlanning.prototype.update).toBe(update);
        expect((await graph!.lane.reload()).stockInValidatedAt).toBeNull();
        expect((await graph!.bundles[1].reload()).status).toBe("QR_GENERATED");
        await move("IN", [graph!.bundles[1].id]);
        await expect(validate()).rejects.toMatchObject({
            code: "PLAN_REPORT_LANE_COMPLETED",
        });
    });
    it("rejects a foreign/missing saved Lane and read-only Validate permission", async () => {
        const input = {
            params: { id: graph!.header.id, laneId: uuidv7() },
            body: { note: "wrong target", expectedStockInBundles: 1 },
            actor: { id: actorId, RoleId: ROLE_ID.ADMIN },
        };
        await expect(validateLane.execute(input)).rejects.toMatchObject({
            num: 404,
            code: "PLAN_REPORT_NOT_FOUND",
        });
        await expect(
            withPlanningPermission(
                PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.VALIDATE,
                reader,
                () =>
                    validateLane.execute({
                        ...input,
                        params: {
                            id: graph!.header.id,
                            laneId: graph!.lane.id,
                        },
                        actor: reader,
                    }),
            ),
        ).rejects.toMatchObject({ num: 403 });
    });

    it("allows exactly one committed closure for duplicate concurrent Validate", async () => {
        await move("IN");
        const results = await Promise.allSettled([validate(), validate()]);
        expect(
            results.filter((result) => result.status === "fulfilled"),
        ).toHaveLength(1);
        const failed = results.find((result) => result.status === "rejected");
        expect(
            failed && failed.status === "rejected" ? failed.reason : null,
        ).toMatchObject({ code: "PLAN_REPORT_LANE_ALREADY_VALIDATED" });
        expect((await graph!.header.reload()).notCompletedLaneCount).toBe(1);
    });

    it("serializes final first-IN against Validate without releasing or counting a bundle twice", async () => {
        await move("IN");
        const attempts = await Promise.allSettled([
            validate(),
            move("IN", [graph!.bundles[1].id]),
        ]);
        expect(attempts.some((attempt) => attempt.status === "fulfilled")).toBe(
            true,
        );
        const lane = await graph!.lane.reload();
        const header = await graph!.header.reload();
        if (lane.reportStatus === "COMPLETED") {
            expect(lane.stockInBundles).toBe(2);
            expect(lane.stockInValidatedAt).toBeNull();
            expect(header.completedLaneCount).toBe(1);
            expect(header.notCompletedLaneCount).toBe(0);
        } else {
            expect(lane.reportStatus).toBe("NOT_COMPLETED");
            expect(lane.stockInBundles).toBe(1);
            expect(header.notCompletedLaneCount).toBe(1);
            expect(header.completedLaneCount).toBe(0);
            expect((await graph!.bundles[1].reload()).status).toBe("INVALID");
        }
    });

    it("allows an already-stocked Bundle OUT concurrently with Lane Validate without making it gap", async () => {
        await move("IN");
        const attempts = await Promise.allSettled([validate(), move("OUT")]);
        expect(
            attempts.every((attempt) => attempt.status === "fulfilled"),
        ).toBe(true);
        expect(await graph!.bundles[0].reload()).toMatchObject({
            status: "STOCK_OUT",
            stockInGapAt: null,
        });
        expect((await graph!.lane.reload()).validatedGapBundles).toBe(1);
        expect(await graph!.header.reload()).toMatchObject({
            stockInBundles: 1,
            stockOutBundles: 1,
            notCompletedLaneCount: 1,
        });
    });

    it("reports committed first-IN progress with read-only versus Validate capabilities", async () => {
        await graph!.header.update({ productionDueDate: "2091-02-25" });
        const period = { dueDateFrom: "2091-02-01", dueDateTo: "2091-02-28" };
        await move("IN");
        const result = await withPlanningPermission(
            PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.READ,
            reader,
            () => reportDetail.execute({ id: graph!.header.id }, reader),
        );
        expect(result).toMatchObject({
            plannedBundles: 2,
            plannedPcs: 8,
            stockInBundles: 1,
            stockInPcs: 4,
            gapBundles: 1,
            gapPcs: 4,
            percentageStockIn: 50,
            reportStatus: "ON_CHECKING",
            lanes: [
                {
                    canValidate: false,
                    returnedPcs: null,
                    sources: [{ id: graph!.line.id, returnedPcs: null }],
                },
            ],
        });
        const admin = { id: actorId, RoleId: ROLE_ID.ADMIN };
        expect(
            (await reportDetail.execute({ id: graph!.header.id }, admin))
                .lanes[0].canValidate,
        ).toBe(true);
        const list = await withPlanningPermission(
            PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.READ,
            reader,
            () => reports.execute(period, reader),
        );
        expect(
            list.records.find((row) => row.id === graph!.header.id),
        ).toMatchObject({
            plannedBundles: 2,
            stockInBundles: 1,
            percentageStockIn: 50,
        });
        const summary = await withPlanningPermission(
            PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.READ,
            reader,
            () => reportSummary.execute(period, reader),
        );
        expect(summary.plannedBundles).toBeGreaterThanOrEqual(2);
        expect(summary.stockInBundles).toBeGreaterThanOrEqual(1);
        await expect(
            withPlanningPermission(
                PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.READ,
                denied,
                () => reportDetail.execute({ id: graph!.header.id }, denied),
            ),
        ).rejects.toMatchObject({ num: 403 });
    });

    it("returns stable 404 for Draft report and excludes it from period membership", async () => {
        await graph!.header.update({ status: "DRAFT" });
        await expect(
            reportDetail.execute({ id: graph!.header.id }, reader),
        ).rejects.toMatchObject({ num: 404, code: "PLAN_REPORT_NOT_FOUND" });
        await expect(
            reportDetail.execute(
                { id: graph!.header.id },
                { ...reader, CustomerId: uuidv7() },
            ),
        ).rejects.toMatchObject({ num: 403 });
    });

    it("IN/OUT/re-IN cycles change stock each time but milestones only once", async () => {
        for (const direction of ["IN", "OUT", "IN", "OUT"] as const) {
            expect(await move(direction)).toMatchObject({
                successCount: 1,
                failedCount: 0,
            });
        }
        expect((await DB_PRIMARY.Item.findByPk(itemId))!.stockPcs).toBe(100);
        const header = await graph!.header.reload();
        expect(header.stockInBundles).toBe(1);
        expect(Number(header.stockInPcs)).toBe(4);
        expect(header.stockOutBundles).toBe(1);
        expect((await graph!.line.reload()).stockInBundles).toBe(1);
        expect(
            await DB_PRIMARY.InventoryMovement.count({
                where: { refId: graph!.header.id },
            }),
        ).toBe(4);
        const repeated = await move("OUT");
        expect(repeated.results[0]).toMatchObject({
            status: "FAILED",
            reason: "INVALID_STATUS",
            reasonMessage: expect.any(String),
        });
    });

    it("completes one Lane once and rejects duplicate IN without a new event", async () => {
        const ids = graph!.bundles.map((bundle) => bundle.id);
        expect(await move("IN", ids)).toMatchObject({ successCount: 2 });
        expect((await graph!.lane.reload()).reportStatus).toBe("COMPLETED");
        expect(await graph!.header.reload()).toMatchObject({
            stockInBundles: 2,
            completedLaneCount: 1,
            reportStatus: "FULL_STOCK_IN",
        });
        const repeated = await move("IN", ids);
        expect(repeated.failedCount).toBe(2);
        expect(
            repeated.results.every(
                (result) =>
                    result.status === "FAILED" &&
                    result.reason === "ALREADY_IN_STOCK",
            ),
        ).toBe(true);
        expect(
            await DB_PRIMARY.InventoryMovement.count({
                where: { refId: graph!.header.id },
            }),
        ).toBe(1);
        expect((await graph!.header.reload()).completedLaneCount).toBe(1);
    });

    it.each(["detail", "balance"])(
        "rolls the entire Item event back after a %s failure",
        async (point) => {
            if (point === "detail")
                vi.spyOn(
                    DB_PRIMARY.InventoryMovementBundle,
                    "bulkCreate",
                ).mockRejectedValueOnce(new Error("Injected detail failure"));
            else
                vi.spyOn(
                    DB_PRIMARY.Item.prototype,
                    "update",
                ).mockRejectedValueOnce(new Error("Injected balance failure"));
            expect(await move("IN")).toMatchObject({
                successCount: 0,
                failedCount: 1,
                results: [{ reason: "SYSTEM_ERROR" }],
            });
            expect(
                await DB_PRIMARY.InventoryMovement.count({
                    where: { refId: graph!.header.id },
                }),
            ).toBe(0);
            expect((await DB_PRIMARY.Item.findByPk(itemId))!.stockPcs).toBe(
                100,
            );
            expect((await graph!.bundles[0].reload()).status).toBe(
                "QR_GENERATED",
            );
            expect((await graph!.header.reload()).stockInBundles).toBe(0);
        },
    );

    it("serializes concurrent IN attempts without duplicate ledger/progress", async () => {
        const attempts = await Promise.allSettled([move("IN"), move("IN")]);
        expect(
            attempts.every((attempt) => attempt.status === "fulfilled"),
        ).toBe(true);
        const outcomes = attempts.flatMap((attempt) =>
            attempt.status === "fulfilled" ? [attempt.value] : [],
        );
        expect(
            outcomes.reduce((sum, result) => sum + result.successCount, 0),
        ).toBe(1);
        expect(
            await DB_PRIMARY.InventoryMovement.count({
                where: { refId: graph!.header.id },
            }),
        ).toBe(1);
        expect((await graph!.header.reload()).stockInBundles).toBe(1);
    });

    it("serializes duplicate OUT attempts without duplicate stock delta or unique OUT progress", async () => {
        await move("IN");
        const attempts = await Promise.allSettled([move("OUT"), move("OUT")]);
        expect(
            attempts.every((attempt) => attempt.status === "fulfilled"),
        ).toBe(true);
        const results = attempts.flatMap((attempt) =>
            attempt.status === "fulfilled" ? [attempt.value] : [],
        );
        expect(
            results.reduce((sum, result) => sum + result.successCount, 0),
        ).toBe(1);
        expect(
            await DB_PRIMARY.InventoryMovement.count({
                where: { refId: graph!.header.id, movementType: "OUT" },
            }),
        ).toBe(1);
        expect((await DB_PRIMARY.Item.findByPk(itemId))!.stockPcs).toBe(100);
        expect(await graph!.header.reload()).toMatchObject({
            stockInBundles: 1,
            stockOutBundles: 1,
        });
    });
    it("groups one Item spanning two Plannings into two chained events and updates balance once", async () => {
        const other = await createPlanningInventoryReadGraph({
            yardId,
            actorId,
            productId,
            resourceId: yard.resources[0].id,
            ItemId: itemId,
            bundleCounterStart: 2000,
        });
        extraGraphs.push(other.header.id);
        const update = vi.spyOn(DB_PRIMARY.Item.prototype, "update");
        expect(
            await move("IN", [graph!.bundles[0].id, other.bundles[0].id]),
        ).toMatchObject({ successCount: 2 });
        expect(update).toHaveBeenCalledTimes(1);
        const events = await DB_PRIMARY.InventoryMovement.findAll({
            where: { refId: [graph!.header.id, other.header.id] },
            order: [["movementCode", "ASC"]],
        });
        expect(
            events.map((event) => [event.qtyBefore, event.qty, event.qtyAfter]),
        ).toEqual([
            [100, 4, 104],
            [104, 4, 108],
        ]);
    });

    it.each([1, 2])(
        "keeps other Item commits when Item transaction %i rolls back, retaining request order",
        async (failedTransaction) => {
            const other = await createPlanningInventoryReadGraph({
                yardId,
                actorId,
                productId: otherProductId,
                resourceId: yard.resources[0].id,
                ItemId: otherItemId,
            });
            extraGraphs.push(other.header.id);
            const createDetails =
                DB_PRIMARY.InventoryMovementBundle.bulkCreate.bind(
                    DB_PRIMARY.InventoryMovementBundle,
                );
            const detailWrite = vi.spyOn(
                DB_PRIMARY.InventoryMovementBundle,
                "bulkCreate",
            );
            if (failedTransaction === 2)
                detailWrite.mockImplementationOnce((rows, options) =>
                    createDetails(rows, options),
                );
            detailWrite.mockRejectedValueOnce(new Error("one Item fails"));
            const requested = [other.bundles[0].id, graph!.bundles[0].id];
            const result = await move("IN", requested);
            expect(result).toMatchObject({
                total: 2,
                successCount: 1,
                failedCount: 1,
            });
            expect(result.results.map((row) => row.bundleId)).toEqual(
                requested,
            );
            expect(
                await DB_PRIMARY.InventoryMovement.count({
                    where: { refId: [graph!.header.id, other.header.id] },
                }),
            ).toBe(1);
            const balances = await DB_PRIMARY.Item.findAll({
                where: { id: [itemId, otherItemId] },
            });
            expect(balances.map((item) => item.stockPcs).sort()).toEqual([
                100, 104,
            ]);
            for (const bundle of [other.bundles[0], graph!.bundles[0]]) {
                const outcome = result.results.find(
                    (row) => row.bundleId === bundle.id,
                )!;
                expect((await bundle.reload()).status).toBe(
                    outcome.status === "SUCCESS" ? "IN_STOCK" : "QR_GENERATED",
                );
            }
        },
    );

    it("completes a shared Lane once across two Item transactions with unequal PCS", async () => {
        const otherItem = (await DB_PRIMARY.Item.findByPk(otherItemId))!;
        const sourceData = graph!.source.get({ plain: true });
        const secondSource = await DB_PRIMARY.ProductionPlanningSource.create({
            ...sourceData,
            id: uuidv7(),
            ProductMasterId: otherProductId,
            ItemId: otherItemId,
            itemCodeSnapshot: otherItem.itemCode,
            plannedQty: 6,
        });
        const secondLine = await DB_PRIMARY.ProductionPlanningPoLine.create({
            id: uuidv7(),
            ProductionPlanningPoId: graph!.po.id,
            ProductionPlanningSourceId: secondSource.id,
            ProductionPlanningLaneId: graph!.lane.id,
            allocatedQty: 6,
            plannedBundles: 1,
            updatedAt: null,
        });
        await graph!.source.update({ plannedQty: 4 });
        await graph!.line.update({ allocatedQty: 4, plannedBundles: 1 });
        await graph!.bundles[1].update({
            ProductionPlanningPoLineId: secondLine.id,
            piecesCount: 6,
        });
        await graph!.header.update({ totalPcs: 10 });
        await graph!.lane.update({ plannedPcs: 10 });
        const result = await move(
            "IN",
            graph!.bundles.map((bundle) => bundle.id),
        );
        expect(result.successCount).toBe(2);
        expect(await graph!.header.reload()).toMatchObject({
            stockInBundles: 2,
            completedLaneCount: 1,
            reportStatus: "FULL_STOCK_IN",
        });
        expect(Number(graph!.header.stockInPcs)).toBe(10);
        expect(Number((await graph!.lane.reload()).stockInPcs)).toBe(10);
        expect((await DB_PRIMARY.Item.findByPk(itemId))!.stockPcs).toBe(104);
        expect((await DB_PRIMARY.Item.findByPk(otherItemId))!.stockPcs).toBe(
            106,
        );
    });

    it("rejects all eligible bundles of an Item on overflow or insufficient OUT balance", async () => {
        const ids = graph!.bundles.map((bundle) => bundle.id);
        await DB_PRIMARY.Item.update(
            { stockPcs: 4294967295 },
            { where: { id: itemId } },
        );
        const overflow = await move("IN", ids);
        expect(
            overflow.results.every(
                (result) =>
                    result.status === "FAILED" &&
                    result.reason === "STOCK_LIMIT_EXCEEDED",
            ),
        ).toBe(true);
        await DB_PRIMARY.Item.update(
            { stockPcs: 0 },
            { where: { id: itemId } },
        );
        await DB_PRIMARY.ProductionPlanningBundle.update(
            { status: "IN_STOCK" },
            { where: { id: ids } },
        );
        const insufficient = await move("OUT", ids);
        expect(
            insufficient.results.every(
                (result) =>
                    result.status === "FAILED" &&
                    result.reason === "INSUFFICIENT_STOCK",
            ),
        ).toBe(true);
        expect(
            await DB_PRIMARY.InventoryMovement.count({
                where: { refId: graph!.header.id },
            }),
        ).toBe(0);
    });

    it("blocks re-IN after Lane validation while leaving OUT allowed", async () => {
        expect((await move("IN")).successCount).toBe(1);
        // Validation writer belongs to A6; this test supplies only its committed Lane gate.
        await graph!.lane.update({
            stockInValidatedAt: new Date(),
            reportStatus: "NOT_COMPLETED",
        });
        expect((await move("OUT")).successCount).toBe(1);
        expect((await move("IN")).results[0]).toMatchObject({
            status: "FAILED",
            reason: "PLANNING_LANE_VALIDATED",
        });
    });

    it("looks up saved physical Lane/Item and does not change balance or require artifacts/BC", async () => {
        const bundle = graph!.bundles[0];
        await bundle.update({ status: "STOCK_OUT" });
        const result = await lookup.execute({ code: ` ${bundle.bundleCode} ` });
        expect(result).toMatchObject({
            id: bundle.id,
            status: "STOCK_OUT",
            bcProdOrderNo: null,
            Item: {
                id: itemId,
                itemCode: graph!.source.itemCodeSnapshot,
                lengthMm: 2250,
            },
            Lane: { id: graph!.lane.id, laneCode: "SAVED-LANE" },
        });
        expect((await DB_PRIMARY.Item.findByPk(itemId))!.stockPcs).toBe(100);
    });

    it("uses EXTRA's physical PO Line Lane even though its PO header Lane is null", async () => {
        await graph!.source.update({ sourceType: "EXTRA" });
        await graph!.po.update({
            poType: "EXTRA",
            ProductionPlanningLaneId: null,
            bcProdOrderNo: "TEST-PO",
        });
        expect(
            await lookup.execute({ code: graph!.bundles[0].bundleCode }),
        ).toMatchObject({
            bcProdOrderNo: "TEST-PO",
            Lane: { id: graph!.lane.id, laneCode: "SAVED-LANE" },
        });
    });

    it("returns 404 for Draft/missing and controlled 500 for Processed without Item binding", async () => {
        await expect(lookup.execute({ code: "UNKNOWN" })).rejects.toMatchObject(
            { num: 404 },
        );
        await graph!.header.update({ status: "DRAFT" });
        await expect(
            lookup.execute({ code: graph!.bundles[0].bundleCode }),
        ).rejects.toMatchObject({ num: 404 });
        await graph!.header.update({ status: "PROCESSED" });
        await graph!.source.update({ ItemId: null });
        await expect(
            lookup.execute({ code: graph!.bundles[0].bundleCode }),
        ).rejects.toMatchObject({ num: 500 });
        expect((await graph!.source.reload()).ItemId).toBeNull();
    });

    it("rejects an EXTRA Source incorrectly attached to a REGULAR PO without repairing it", async () => {
        await graph!.source.update({ sourceType: "EXTRA" });
        await expect(
            lookup.execute({ code: graph!.bundles[0].bundleCode }),
        ).rejects.toMatchObject({ num: 500 });
        expect((await graph!.po.reload()).poType).toBe("REGULAR");
    });

    it("allows history read but denies an authenticated role lacking the existing read permission", async () => {
        await expect(readHistory()).resolves.toMatchObject({
            count: 0,
            records: [],
            pageNum: 0,
        });
        await expect(readHistory(denied)).rejects.toMatchObject({ num: 403 });
        await expect(
            withPlanningPermission(
                PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.READ,
                undefined,
                () => history.execute({ ItemId: itemId }),
            ),
        ).rejects.toMatchObject({ num: 403 });
    });

    it("reads event identity and literal search/date scope without legacy ledger or BC enrichment", async () => {
        const code = "MV-TEST-" + uuidv7().replace(/-/g, "").slice(-16);
        const row = await DB_PRIMARY.InventoryMovement.create({
            movementCode: code,
            ItemId: itemId,
            CreatedByAccountId: reader.id,
            movementType: "IN",
            qty: 8,
            qtyBefore: 10,
            qtyAfter: 18,
            refType: "PRODUCTION_PLANNING",
            refId: graph!.header.id,
            refCode: "PP_%!",
            createdAt: new Date("2026-11-24T16:30:00Z"),
            updatedAt: null,
        });
        movements.push(row.id);
        await row.reload();
        expect(row.createdAt.toISOString(), "fixture timestamp must survive database round-trip in UTC")
            .toBe("2026-11-24T16:30:00.000Z");
        const unfiltered = await readHistory(reader);
        expect(unfiltered.records.some((record) => record.movementCode === code), "Item-scoped history must include the saved event").toBe(true);
        const searchOnly = await readHistory(reader, { search: "_%!" });
        expect(searchOnly.count, "literal underscore/percent/exclamation search without a date filter").toBe(1);
        const dateOnly = await readHistory(reader, { createdAt: "2026-11-25", timezone: "Asia/Singapore" });
        expect(dateOnly.count, "Singapore date filter without search must include 16:30 UTC on the prior day").toBe(1);
        const page = await readHistory(reader, {
            search: "_%!",
            createdAt: "2026-11-25",
            timezone: "Asia/Singapore",
        });
        expect(page).toMatchObject({
            count: 1,
            records: [
                {
                    movementCode: code,
                    refCode: "PP_%!",
                    CreatedByAccount: { id: reader.id },
                },
            ],
        });
        expect(page.records[0]).not.toHaveProperty("bcProductionEntryOutbox");
        await expect(
            readHistory(reader, {
                search: code,
                createdAt: "2026-11-24",
                timezone: "Asia/Singapore",
            }),
        ).resolves.toMatchObject({ count: 0 });
        expect((await DB_PRIMARY.Item.findByPk(itemId))!.stockPcs).toBe(100);
    });
});
