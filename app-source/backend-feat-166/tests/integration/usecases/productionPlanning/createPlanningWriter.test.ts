import { captureInventoryNumbering } from "../../../../src/usecases/productionPlanning/PlanningInventoryNumbering";
import { submitPlanningInventoryMovementUseCase } from "../../../../src/usecases/inventoryMovement/SubmitPlanningInventoryMovementUseCase";
import { validateProductionPlanReportLaneUseCase } from "../../../../src/usecases/productionPlanReport/ValidateProductionPlanReportLaneUseCase";
import { getProductionPlanReportUseCase } from "../../../../src/usecases/productionPlanReport/GetProductionPlanReportUseCase";
import config from "../../../../src/config/AllConfig";
import { withPlanningPermission } from "../../../fixtures/productionPlanning";
import { listSalesOrderPlanningMonitorsUseCase as monitorList } from "../../../../src/usecases/productionPlanning/ListSalesOrderPlanningMonitorsUseCase";
import { getSalesOrderPlanningMonitorUseCase as monitorOverview } from "../../../../src/usecases/productionPlanning/GetSalesOrderPlanningMonitorUseCase";
import { listSalesOrderPlanningMonitorLinesUseCase as monitorLines } from "../../../../src/usecases/productionPlanning/ListSalesOrderPlanningMonitorLinesUseCase";
import { PERMISSION_CODE } from "../../../../src/constants/permissions";
import { updateProductionPlanningUseCase as update } from "../../../../src/usecases/productionPlanning/UpdateProductionPlanningUseCase";
import { deleteProductionPlanningUseCase as removeUseCase } from "../../../../src/usecases/productionPlanning/DeleteProductionPlanningUseCase";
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
import { v7 as uuidv7 } from "uuid";
import {
    createTestInternalAccount,
    createTestPanelProduct,
    ROLE_ID,
    createTestCustomer,
    createTestProject,
    createTestCustomerAccount,
    createTestTruck,
    createTestOrder,
    clearOrderTestState,
    assignProductsToProject,
    createTestRole,
    assignPermissionsToRoleBulk,
} from "../../../fixtures";
import { generateItemCode } from "../../../../src/helpers/ItemHelper";
import { QueryTypes, type QueryOptions } from "sequelize";
import { langHelper } from "../../../../src/helpers/LangHelper";
import { planningHeaderNumbering } from "../../../../src/usecases/productionPlanning/PlanningSequence";
import { PRODUCTION_PLANNING as P } from "../../../../src/constants/ProductionPlanningConstants";
import {
    createYardFixture,
    yardCreateBody,
    removeYardFixtures,
} from "../../../fixtures/yardConfiguration";
import { removePlanningReadGraphs } from "../../../fixtures/productionPlanning";
import { createYardConfigurationUseCase } from "../../../../src/usecases/yardConfiguration/CreateYardConfigurationUseCase";
import { createProductionPlanningUseCase as create } from "../../../../src/usecases/productionPlanning/CreateProductionPlanningUseCase";

describe("Planning writer local transaction integration", () => {
    let previousRbac: boolean;
    let actor: { id: string; RoleId: string },
        productId: string,
        estimatedProductId: string,
        uploadId: string | null,
        estimatedUploadId: string | null,
        yardId: string;
    let fixture: Awaited<ReturnType<typeof createYardFixture>>;
    let projectId: string, customerAccountId: string, truckId: string;
    let ownedTruck: Awaited<ReturnType<typeof createTestTruck>> | undefined;
    let monitorActor: { id: string; RoleId: string };
    const writers: Partial<
        Record<"CREATE" | "UPDATE" | "DELETE", { id: string; RoleId: string }>
    > = {};
    async function permissionActor(code: string) {
        const role = await createTestRole();
        const permission = await DB_PRIMARY.Permission.findOne({
            where: { code },
        });
        if (!permission) throw new Error("Missing seeded permission: " + code);
        await assignPermissionsToRoleBulk([
            { RoleId: role.id, PermissionId: permission.id },
        ]);
        const account = await createTestInternalAccount({ RoleId: role.id });
        return { id: account.id, RoleId: role.id };
    }
    beforeAll(async () => {
        previousRbac = config.env.RBAC_ENFORCEMENT;
        config.env.RBAC_ENFORCEMENT = true;
        actor = {
            id: (await createTestInternalAccount()).id,
            RoleId: ROLE_ID.ADMIN,
        };
        const product = await createTestPanelProduct({
            thicknessMm: 100,
            diameterMm: 64,
            panelType: "XS",
            widthMm: 760,
            dryWeightPerM2: 79,
            lengthStepMm: 50,
        });
        productId = product.id;
        uploadId = (await DB_PRIMARY.ProductMaster.findByPk(productId))!
            .ImageUploadId;
        estimatedProductId = (
            await createTestPanelProduct({
                panelType: "XS_WATERPROOF",
                thicknessMm: 100,
                diameterMm: 64,
                widthMm: 760,
                dryWeightPerM2: 79,
                lengthStepMm: 50,
            })
        ).id;
        estimatedUploadId = (await DB_PRIMARY.ProductMaster.findByPk(
            estimatedProductId,
        ))!.ImageUploadId;
        const customer = await createTestCustomer();
        projectId = (await createTestProject(customer.id)).id;
        customerAccountId = (
            await createTestCustomerAccount(customer.id, {
                ProjectIds: [projectId],
            })
        ).id;
        // Truck size/capacity is unique and older test runs may retain this shared master.
        const existingTruck = await DB_PRIMARY.Truck.findOne({
            where: { size: "MEDIUM", maxLoadTon: 10 },
            paranoid: false,
        });
        if (existingTruck) {
            if (existingTruck.deletedAt || existingTruck.status !== "ACTIVE")
                throw new Error(
                    "The shared MEDIUM/10-ton test truck must be active and not deleted",
                );
            truckId = existingTruck.id;
        } else {
            ownedTruck = await createTestTruck();
            truckId = ownedTruck.id;
        }
        await assignProductsToProject(projectId, [productId]);
        monitorActor = await permissionActor(
            PERMISSION_CODE.INVENTORY.SALES_ORDER_PLANNING_MONITOR.READ,
        );
        for (const action of ["CREATE", "UPDATE", "DELETE"] as const)
            writers[action] = await permissionActor(
                PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING[action],
            );
    });
    beforeEach(async () => {
        fixture = await createYardFixture(
            "M" + uuidv7().replace(/-/g, "").slice(-12),
        );
        const data = yardCreateBody(fixture);
        data.lanes.forEach((l) => {
            l.capacityMeters = 100;
        });
        yardId = (
            await createYardConfigurationUseCase.execute({
                data,
                accountId: actor.id,
            })
        ).id;
    });
    afterEach(async () => {
        vi.restoreAllMocks();
        const headers = await DB_PRIMARY.ProductionPlanning.findAll({
            where: { YardConfigurationId: yardId },
            attributes: ["id"],
        });
        const movements = headers.length
            ? await DB_PRIMARY.InventoryMovement.findAll({
                  where: {
                      refType: "PRODUCTION_PLANNING",
                      refId: headers.map((header) => header.id),
                  },
                  attributes: ["id"],
              })
            : [];
        if (movements.length) {
            const ids = movements.map((row) => row.id);
            await DB_PRIMARY.InventoryMovementBundle.destroy({
                where: { InventoryMovementId: ids },
            });
            await DB_PRIMARY.InventoryMovement.destroy({ where: { id: ids } });
        }
        await removePlanningReadGraphs(headers.map((h) => h.id));
        await clearOrderTestState([projectId]);
        await removeYardFixtures([fixture.candidate.id]);
    });
    afterAll(async () => {
        config.env.RBAC_ENFORCEMENT = previousRbac;
        // Retained/shared trucks belong to other runs; remove only the truck created by this suite.
        if (ownedTruck) {
            await DB_PRIMARY.Truck.destroy({
                where: { id: ownedTruck.id },
                force: true,
            });
            await DB_PRIMARY.Upload.destroy({
                where: { id: ownedTruck.ImageUploadId },
            });
        }
        await DB_PRIMARY.ProjectBsoLineProduct.destroy({
            where: { ProductMasterId: productId },
        });
        await DB_PRIMARY.ProjectAllowedProduct.destroy({
            where: { ProductMasterId: productId },
        });
        await DB_PRIMARY.BcBlanketSalesOrderLine.update(
            { ProductMasterId: null },
            { where: { ProductMasterId: productId } },
        );
        await DB_PRIMARY.Item.destroy({
            where: { ProductMasterId: [productId, estimatedProductId] },
        });
        await DB_PRIMARY.ProductMaster.destroy({
            where: { id: [productId, estimatedProductId] },
            force: true,
        });
        if (uploadId)
            await DB_PRIMARY.Upload.destroy({ where: { id: uploadId } });
        if (estimatedUploadId)
            await DB_PRIMARY.Upload.destroy({
                where: { id: estimatedUploadId },
            });
        await DB_PRIMARY.Account.destroy({
            where: { id: actor.id },
            force: true,
        });
        if (customerAccountId)
            await DB_PRIMARY.Account.destroy({
                where: { id: customerAccountId },
                force: true,
            });
        for (const scopedActor of [monitorActor, ...Object.values(writers)]) {
            if (!scopedActor) continue;
            await DB_PRIMARY.Account.destroy({
                where: { id: scopedActor.id },
                force: true,
            });
            await DB_PRIMARY.RolePermission.destroy({
                where: { RoleId: scopedActor.RoleId },
            });
            await DB_PRIMARY.Role.destroy({
                where: { id: scopedActor.RoleId },
                force: true,
            });
        }
    });
    const body = (status: "DRAFT" | "PROCESSED" = "PROCESSED") => ({
        status,
        productionDueDate: "2026-11-25",
        YardConfigurationId: yardId,
        sources: [
            {
                sourceKey: "custom",
                sourceType: "WITHOUT_SO",
                ProductMasterId: productId,
                lengthMm: 2250,
                plannedQty: 8,
            },
        ],
        lanes: [
            {
                BcResourceId: fixture.resources[0].id,
                bundles: [
                    { sourceKey: "custom", piecesCount: 4 },
                    { sourceKey: "custom", piecesCount: 4 },
                ],
            },
        ],
    });
    const run = (data: unknown = body(), key = uuidv7(), submitter = actor) =>
        withPlanningPermission(
            PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING.CREATE,
            submitter,
            () =>
                create.execute({
                    body: data,
                    headers: { "idempotency-key": key },
                    actorId: submitter.id,
                    actor: submitter,
                }),
        );
    async function confirmedLine() {
        const orders = await createTestOrder(
            {
                projectId,
                accountId: customerAccountId,
                truckId,
                panelProductId: productId,
            },
            {
                items: [
                    {
                        ProductMasterId: productId,
                        lengthMm: 3000,
                        quantity: 8,
                        displayOrder: 1,
                    },
                ],
            },
        );
        const orderId = orders[0].id;
        await DB_PRIMARY.Order.update(
            { status: "order_confirmed" },
            { where: { id: orderId } },
        );
        const line = await DB_PRIMARY.OrderItem.findOne({
            where: { OrderId: orderId },
        });
        if (!line) throw new Error("Missing test SO line");
        const product = await DB_PRIMARY.ProductMaster.findByPk(productId);
        await line.update({ itemCode: generateItemCode(product!, 3000) });
        return line;
    }
    it("releases only the committed SO gap, preserving stock and original allocation and preventing double release", async () => {
        const line = await confirmedLine();
        await DB_PRIMARY.Order.update(
            { firstConfirmedAt: new Date() },
            { where: { id: Number(line.OrderId) } },
        );
        const created = await run({
            ...body(),
            sources: [
                {
                    sourceKey: "custom",
                    sourceType: "SO",
                    OrderItemId: line.id,
                    plannedQty: 8,
                },
            ],
        });
        const children = await childIds(created.id);
        const lane = (await DB_PRIMARY.ProductionPlanningLane.findOne({
            where: { ProductionPlanningId: created.id },
        }))!;
        await withPlanningPermission(
            PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_IN,
            actor,
            () =>
                submitPlanningInventoryMovementUseCase.execute(
                    {
                        body: { bundleIds: [children.bundles[0].id] },
                        actorId: actor.id,
                    },
                    "IN",
                ),
        );
        const source = (await DB_PRIMARY.ProductionPlanningSource.findOne({
            where: { ProductionPlanningId: created.id },
        }))!;
        const stockBefore = (await DB_PRIMARY.Item.findByPk(source.ItemId!))!
            .stockPcs;
        const validate = () =>
            withPlanningPermission(
                PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.VALIDATE,
                actor,
                () =>
                    validateProductionPlanReportLaneUseCase.execute({
                        params: { id: created.id, laneId: lane.id },
                        body: { note: "SO gap", expectedStockInBundles: 1 },
                        actor,
                    }),
            );
        await line.update({ qtyProductionPlanned: 3 });
        await expect(validate()).rejects.toMatchObject({ num: 500 });
        expect((await lane.reload()).stockInValidatedAt).toBeNull();
        expect((await children.bundles[1].reload()).status).toBe(
            "QR_GENERATED",
        );
        await line.update({ qtyProductionPlanned: 8 });
        const headerUpdate = vi
            .spyOn(DB_PRIMARY.ProductionPlanning.prototype, "update")
            .mockRejectedValueOnce(new Error("late SO release rollback"));
        await expect(validate()).rejects.toThrow("late SO release rollback");
        headerUpdate.mockRestore();
        expect((await line.reload()).qtyProductionPlanned).toBe(8);
        expect((await lane.reload()).stockInValidatedAt).toBeNull();
        expect((await children.bundles[1].reload()).status).toBe(
            "QR_GENERATED",
        );
        await validate();
        expect((await line.reload()).qtyProductionPlanned).toBe(4);
        expect((await DB_PRIMARY.Item.findByPk(source.ItemId!))!.stockPcs).toBe(
            stockBefore,
        );
        expect(
            (await DB_PRIMARY.ProductionPlanningPoLine.findByPk(
                children.lines[0],
            ))!.allocatedQty,
        ).toBe(8);
        const monitor = await withPlanningPermission(
            PERMISSION_CODE.INVENTORY.SALES_ORDER_PLANNING_MONITOR.READ,
            monitorActor,
            () =>
                monitorLines.execute(
                    { id: Number(line.OrderId) },
                    {},
                    monitorActor,
                ),
        );
        expect(monitor.records.find((row) => row.id === line.id)).toMatchObject(
            {
                qtyProductionPlanned: 4,
                qtyRemainingToPlan: 4,
                allocations: [
                    { allocatedQty: 8, returnedPcs: 4, currentPlannedPcs: 4 },
                ],
            },
        );
        await expect(validate()).rejects.toMatchObject({
            code: "PLAN_REPORT_LANE_ALREADY_VALIDATED",
        });
        expect((await line.reload()).qtyProductionPlanned).toBe(4);
        const replacement = await run({
            ...body(),
            sources: [
                {
                    sourceKey: "custom",
                    sourceType: "SO",
                    OrderItemId: line.id,
                    plannedQty: 4,
                },
            ],
            lanes: body().lanes.map((lane) => ({
                ...lane,
                bundles: [{ sourceKey: "custom", piecesCount: 4 }],
            })),
        });
        expect((await line.reload()).qtyProductionPlanned).toBe(8);
        const replanned = await withPlanningPermission(
            PERMISSION_CODE.INVENTORY.SALES_ORDER_PLANNING_MONITOR.READ,
            monitorActor,
            () =>
                monitorLines.execute(
                    { id: Number(line.OrderId) },
                    {},
                    monitorActor,
                ),
        );
        const allocations = replanned.records.find(
            (row) => row.id === line.id,
        )!.allocations;
        expect(
            allocations.reduce(
                (sum, allocation) => sum + allocation.allocatedQty,
                0,
            ),
        ).toBe(12);
        expect(
            allocations.reduce(
                (sum, allocation) => sum + allocation.currentPlannedPcs,
                0,
            ),
        ).toBe(8);
        expect(
            allocations.find(
                (allocation) => allocation.planningId === replacement.id,
            ),
        ).toMatchObject({
            allocatedQty: 4,
            returnedPcs: 0,
            currentPlannedPcs: 4,
        });
    });
    it("releases independent gaps for the same SO line across two Plannings and excludes prior OUT from gap", async () => {
        const line = await confirmedLine();
        await line.update({ quantity: 16 });
        const data = {
            ...body(),
            sources: [
                {
                    sourceKey: "custom",
                    sourceType: "SO",
                    OrderItemId: line.id,
                    plannedQty: 8,
                },
            ],
        };
        const plans = [await run(data), await run(data)];
        expect((await line.reload()).qtyProductionPlanned).toBe(16);
        for (const [index, plan] of plans.entries()) {
            const children = await childIds(plan.id);
            const lane = (await DB_PRIMARY.ProductionPlanningLane.findOne({
                where: { ProductionPlanningId: plan.id },
            }))!;
            await withPlanningPermission(
                PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_IN,
                actor,
                () =>
                    submitPlanningInventoryMovementUseCase.execute(
                        {
                            body: { bundleIds: [children.bundles[0].id] },
                            actorId: actor.id,
                        },
                        "IN",
                    ),
            );
            if (!index)
                await withPlanningPermission(
                    PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_OUT,
                    actor,
                    () =>
                        submitPlanningInventoryMovementUseCase.execute(
                            {
                                body: { bundleIds: [children.bundles[0].id] },
                                actorId: actor.id,
                            },
                            "OUT",
                        ),
                );
            await withPlanningPermission(
                PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.VALIDATE,
                actor,
                () =>
                    validateProductionPlanReportLaneUseCase.execute({
                        params: { id: plan.id, laneId: lane.id },
                        body: {
                            note: "shared SO gap",
                            expectedStockInBundles: 1,
                        },
                        actor,
                    }),
            );
            expect((await line.reload()).qtyProductionPlanned).toBe(
                16 - (index + 1) * 4,
            );
            expect(
                (await children.bundles[0].reload()).stockInGapAt,
            ).toBeNull();
            expect((await children.bundles[1].reload()).status).toBe("INVALID");
        }
    });
    it("releases only SO gaps from a mixed Lane with unequal PCS and keeps already-OUT bundles fulfilled", async () => {
        const line = await confirmedLine();
        const plan = await run({
            ...body(),
            sources: [
                {
                    sourceKey: "so",
                    sourceType: "SO",
                    OrderItemId: line.id,
                    plannedQty: 8,
                },
                {
                    sourceKey: "custom",
                    sourceType: "WITHOUT_SO",
                    ProductMasterId: productId,
                    lengthMm: 2250,
                    plannedQty: 12,
                },
            ],
            lanes: [
                {
                    BcResourceId: fixture.resources[0].id,
                    bundles: [
                        { sourceKey: "so", piecesCount: 4 },
                        { sourceKey: "so", piecesCount: 4 },
                        { sourceKey: "custom", piecesCount: 6 },
                        { sourceKey: "custom", piecesCount: 6 },
                    ],
                },
            ],
        });
        const sources = await DB_PRIMARY.ProductionPlanningSource.findAll({
            where: { ProductionPlanningId: plan.id },
        });
        const savedLines = await DB_PRIMARY.ProductionPlanningPoLine.findAll({
            where: {
                ProductionPlanningSourceId: sources.map((source) => source.id),
            },
        });
        const bundles = await DB_PRIMARY.ProductionPlanningBundle.findAll({
            where: {
                ProductionPlanningPoLineId: savedLines.map((row) => row.id),
            },
        });
        const soSource = sources.find((source) => source.sourceType === "SO")!;
        const soLine = savedLines.find(
            (row) => row.ProductionPlanningSourceId === soSource.id,
        )!;
        const reached = [
            bundles.find(
                (bundle) => bundle.ProductionPlanningPoLineId === soLine.id,
            )!,
            bundles.find(
                (bundle) => bundle.ProductionPlanningPoLineId !== soLine.id,
            )!,
        ];
        const lane = (await DB_PRIMARY.ProductionPlanningLane.findOne({
            where: { ProductionPlanningId: plan.id },
        }))!;
        await withPlanningPermission(
            PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_IN,
            actor,
            () =>
                submitPlanningInventoryMovementUseCase.execute(
                    {
                        body: { bundleIds: reached.map((bundle) => bundle.id) },
                        actorId: actor.id,
                    },
                    "IN",
                ),
        );
        await withPlanningPermission(
            PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_OUT,
            actor,
            () =>
                submitPlanningInventoryMovementUseCase.execute(
                    { body: { bundleIds: [reached[0].id] }, actorId: actor.id },
                    "OUT",
                ),
        );
        const before = await DB_PRIMARY.Item.findAll({
            where: { id: sources.map((source) => source.ItemId!) },
            order: [["id", "ASC"]],
        });
        await withPlanningPermission(
            PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.VALIDATE,
            actor,
            () =>
                validateProductionPlanReportLaneUseCase.execute({
                    params: { id: plan.id, laneId: lane.id },
                    body: { note: "mixed gaps", expectedStockInBundles: 2 },
                    actor,
                }),
        );
        expect((await line.reload()).qtyProductionPlanned).toBe(4);
        expect(Number((await lane.reload()).validatedGapPcs)).toBe(10);
        expect((await reached[0].reload()).status).toBe("STOCK_OUT");
        expect(reached[0].stockInGapAt).toBeNull();
        const after = await DB_PRIMARY.Item.findAll({
            where: { id: sources.map((source) => source.ItemId!) },
            order: [["id", "ASC"]],
        });
        expect(after.map((item) => item.stockPcs)).toEqual(
            before.map((item) => item.stockPcs),
        );
        const report = await withPlanningPermission(
            PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.READ,
            actor,
            () =>
                getProductionPlanReportUseCase.execute({ id: plan.id }, actor),
        );
        const reportLane = report.lanes[0];
        expect(reportLane.returnedPcs).toBe(4);
        expect(
            reportLane.sources.find((source) => source.id === soLine.id)!
                .returnedPcs,
        ).toBe(4);
        expect(
            reportLane.sources.find((source) => source.id !== soLine.id)!
                .returnedPcs,
        ).toBeNull();
    });
    it("releases a shared SO line independently across two saved Lanes in one Planning", async () => {
        const line = await confirmedLine();
        await line.update({ quantity: 20 });
        const plan = await run({
            ...body(),
            sources: [
                {
                    sourceKey: "custom",
                    sourceType: "SO",
                    OrderItemId: line.id,
                    plannedQty: 20,
                },
            ],
            lanes: fixture.resources.map((resource) => ({
                BcResourceId: resource.id,
                bundles: [
                    { sourceKey: "custom", piecesCount: 6 },
                    { sourceKey: "custom", piecesCount: 4 },
                ],
            })),
        });
        const lanes = await DB_PRIMARY.ProductionPlanningLane.findAll({
            where: { ProductionPlanningId: plan.id },
            order: [["id", "ASC"]],
        });
        expect(lanes).toHaveLength(2);
        for (const [index, lane] of lanes.entries()) {
            const savedLine =
                (await DB_PRIMARY.ProductionPlanningPoLine.findOne({
                    where: { ProductionPlanningLaneId: lane.id },
                }))!;
            const bundle = (await DB_PRIMARY.ProductionPlanningBundle.findOne({
                where: {
                    ProductionPlanningPoLineId: savedLine.id,
                    piecesCount: 6,
                },
            }))!;
            await withPlanningPermission(
                PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_IN,
                actor,
                () =>
                    submitPlanningInventoryMovementUseCase.execute(
                        { body: { bundleIds: [bundle.id] }, actorId: actor.id },
                        "IN",
                    ),
            );
            await withPlanningPermission(
                PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.VALIDATE,
                actor,
                () =>
                    validateProductionPlanReportLaneUseCase.execute({
                        params: { id: plan.id, laneId: lane.id },
                        body: {
                            note: "split SO gap",
                            expectedStockInBundles: 1,
                        },
                        actor,
                    }),
            );
            expect((await line.reload()).qtyProductionPlanned).toBe(
                20 - (index + 1) * 4,
            );
            expect((await savedLine.reload()).allocatedQty).toBe(10);
        }
        const header = (await DB_PRIMARY.ProductionPlanning.findByPk(plan.id))!;
        expect(header.notCompletedLaneCount).toBe(2);
        expect(Number(header.stockInPcs)).toBe(12);
        expect(header.version).toBe(1);
    });
    it("serializes SO quantity ownership when replacement Process overlaps gap Validate", async () => {
        const line = await confirmedLine();
        const data = {
            ...body(),
            sources: [
                {
                    sourceKey: "custom",
                    sourceType: "SO",
                    OrderItemId: line.id,
                    plannedQty: 8,
                },
            ],
        };
        const plan = await run(data);
        const children = await childIds(plan.id);
        const lane = (await DB_PRIMARY.ProductionPlanningLane.findOne({
            where: { ProductionPlanningId: plan.id },
        }))!;
        await withPlanningPermission(
            PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_IN,
            actor,
            () =>
                submitPlanningInventoryMovementUseCase.execute(
                    {
                        body: { bundleIds: [children.bundles[0].id] },
                        actorId: actor.id,
                    },
                    "IN",
                ),
        );
        const replacement = {
            ...data,
            sources: [{ ...data.sources[0], plannedQty: 4 }],
            lanes: data.lanes.map((lane) => ({
                ...lane,
                bundles: [{ sourceKey: "custom", piecesCount: 4 }],
            })),
        };
        const outcomes = await Promise.allSettled([
            withPlanningPermission(
                PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.VALIDATE,
                actor,
                () =>
                    validateProductionPlanReportLaneUseCase.execute({
                        params: { id: plan.id, laneId: lane.id },
                        body: { note: "overlap", expectedStockInBundles: 1 },
                        actor,
                    }),
            ),
            run(replacement),
        ]);
        expect(outcomes[0].status).toBe("fulfilled");
        expect((await line.reload()).qtyProductionPlanned).toBe(
            outcomes[1].status === "fulfilled" ? 8 : 4,
        );
        if (outcomes[1].status === "rejected")
            expect(outcomes[1].reason).toMatchObject({ num: 409 });
        expect((await children.bundles[1].reload()).status).toBe("INVALID");
    });
    async function setLaneCapacity(capacityMeters: number) {
        await DB_PRIMARY.YardLaneConfiguration.update(
            { capacityMeters },
            {
                where: {
                    YardConfigurationId: yardId,
                    BcResourceId: fixture.resources[0].id,
                },
            },
        );
    }
    async function expectNoPlanning() {
        expect(
            await DB_PRIMARY.ProductionPlanning.count({
                where: { YardConfigurationId: yardId },
            }),
        ).toBe(0);
    }
    it.each(["SO", "PRODUCT", "RESOURCE"] as const)(
        "returns 404 for a missing %s reference without saving a partial planning",
        async (reference) => {
            const data = body();
            let input: unknown = data;
            if (reference === "SO") {
                input = {
                    ...data,
                    sources: [
                        {
                            sourceKey: "custom",
                            sourceType: "SO",
                            OrderItemId: uuidv7(),
                            plannedQty: 8,
                        },
                    ],
                };
            } else if (reference === "PRODUCT") {
                data.sources[0].ProductMasterId = uuidv7();
            } else {
                data.lanes[0].BcResourceId = uuidv7();
            }
            await expect(run(input)).rejects.toMatchObject({ num: 404 });
            await expectNoPlanning();
        },
    );
    it("saves estimated density as Partial in Draft but rejects direct Process and Draft Process", async () => {
        const data = body("DRAFT");
        data.sources[0].ProductMasterId = estimatedProductId;
        const created = await run(data);
        expect(
            await DB_PRIMARY.ProductionPlanning.findByPk(created.id),
        ).toMatchObject({
            status: "DRAFT",
            version: 1,
            volumeState: "PARTIAL",
            concreteVolumeM3: "1.080720",
        });
        const source = await DB_PRIMARY.ProductionPlanningSource.findOne({
            where: { ProductionPlanningId: created.id },
        });
        expect(source).toMatchObject({
            densityUsedKgPerM3: 1000,
            isDensityEstimated: true,
        });
        const error = {
            num: 400,
            message: langHelper.t("PlanningVolumeIncomplete"),
        };
        await expect(
            run({ ...data, status: "PROCESSED" }),
        ).rejects.toMatchObject(error);
        await expect(
            edit(
                created.id,
                { ...data, status: "PROCESSED", version: 1 },
                { "idempotency-key": uuidv7() },
            ),
        ).rejects.toMatchObject(error);
        expect(
            await DB_PRIMARY.ProductionPlanning.findByPk(created.id),
        ).toMatchObject({
            status: "DRAFT",
            version: 1,
            processIdempotencyKey: null,
        });
        expect(
            await DB_PRIMARY.ProductionPlanning.count({
                where: { YardConfigurationId: yardId },
            }),
        ).toBe(1);
        expect(
            (await childIds(created.id)).bundles.every(
                (b) => b.bundleCode === null,
            ),
        ).toBe(true);
    });
    it.each(["unconfirmed", "missing_item_code"] as const)(
        "rejects an SO source that is %s without consuming quantity",
        async (reason) => {
            const line = await confirmedLine();
            if (reason === "unconfirmed")
                await DB_PRIMARY.Order.update(
                    { status: "order_created" },
                    { where: { id: line.OrderId } },
                );
            else await line.update({ itemCode: null });
            await expect(run(soPlanning(line, 8))).rejects.toMatchObject({
                num: 400,
                message: langHelper.t(
                    reason === "unconfirmed"
                        ? "PlanningSourceUnavailable"
                        : "PlanningItemCodeMissing",
                ),
            });
            expect((await line.reload()).qtyProductionPlanned).toBe(0);
            await expectNoPlanning();
        },
    );
    it.each([
        "inactive_yard",
        "stale_lane",
        "unconfigured_lane",
        "capacity_exceeded",
    ] as const)(
        "revalidates current Yard/Lane facts at submit: %s",
        async (reason) => {
            if (reason === "inactive_yard")
                await DB_PRIMARY.YardConfiguration.update(
                    { status: "INACTIVE" },
                    { where: { id: yardId } },
                );
            else if (reason === "stale_lane")
                await fixture.resources[0].update({ availabilityVersion: 2 });
            else if (reason === "unconfigured_lane")
                await DB_PRIMARY.YardLaneConfiguration.destroy({
                    where: {
                        YardConfigurationId: yardId,
                        BcResourceId: fixture.resources[0].id,
                    },
                });
            else await setLaneCapacity(17.999);
            const messageKey = {
                inactive_yard: "PlanningYardInactive",
                stale_lane: "PlanningLaneNeedsConfiguration",
                unconfigured_lane: "PlanningLaneNeedsConfiguration",
                capacity_exceeded: "PlanningLaneCapacityExceeded",
            }[reason];
            await expect(run()).rejects.toMatchObject({
                num: 400,
                message: langHelper.t(messageKey),
            });
            await expectNoPlanning();
        },
    );
    it("rejects a Lane belonging to another Yard candidate", async () => {
        const other = await createYardFixture(
            "M" + uuidv7().replace(/-/g, "").slice(-12),
            1,
        );
        try {
            const data = body();
            data.lanes[0].BcResourceId = other.resources[0].id;
            await expect(run(data)).rejects.toMatchObject({
                num: 400,
                message: langHelper.t("PlanningLaneUnavailable"),
            });
            await expectNoPlanning();
        } finally {
            await removeYardFixtures([other.candidate.id]);
        }
    });
    it.each(["too_much_remaining", "extra_only", "split_extra"] as const)(
        "rejects invalid Extra allocation: %s",
        async (reason) => {
            await setLaneCapacity(reason === "too_much_remaining" ? 100 : 20);
            const data = body();
            const extra = {
                ...data.sources[0],
                sourceKey: "extra",
                sourceType: "EXTRA",
                lengthMm: 1000,
                plannedQty: reason === "split_extra" ? 2 : 1,
            };
            data.sources =
                reason === "extra_only" ? [extra] : [...data.sources, extra];
            data.lanes[0].bundles = [
                ...(reason === "extra_only" ? [] : data.lanes[0].bundles),
                ...Array.from({ length: extra.plannedQty }, () => ({
                    sourceKey: "extra",
                    piecesCount: 1,
                })),
            ];
            await expect(run(data)).rejects.toMatchObject({
                num: 400,
                message: langHelper.t("PlanningExtraInvalid"),
            });
            await expectNoPlanning();
        },
    );
    it("allows create-only roles to Save and Process without granting Update or Delete", async () => {
        const submitter = writers.CREATE!;
        const draft = await run(body("DRAFT"), uuidv7(), submitter);
        await expect(
            edit(draft.id, { ...body("DRAFT"), version: 1 }, {}, submitter),
        ).rejects.toMatchObject({ num: 403 });
        await expect(
            remove.execute({ id: draft.id }, { version: 1 }, submitter),
        ).rejects.toMatchObject({ num: 403 });
        expect(await run(body(), uuidv7(), submitter)).toMatchObject({
            status: "PROCESSED",
            version: 1,
        });
        expect(
            await DB_PRIMARY.ProductionPlanning.findByPk(draft.id),
        ).toMatchObject({ status: "DRAFT", version: 1 });
    });
    it("allows update-only roles to Save and Process a Draft without Create or Delete", async () => {
        const submitter = writers.UPDATE!;
        await expect(
            run(body("DRAFT"), uuidv7(), submitter),
        ).rejects.toMatchObject({ num: 403 });
        const draft = await run(body("DRAFT"));
        await expect(
            remove.execute({ id: draft.id }, { version: 1 }, submitter),
        ).rejects.toMatchObject({ num: 403 });
        const save = await edit(
            draft.id,
            { ...body("DRAFT"), version: 1 },
            {},
            submitter,
        );
        expect(save).toMatchObject({ status: "DRAFT", version: 2 });
        expect(
            await edit(
                draft.id,
                { ...body(), version: 2 },
                { "idempotency-key": uuidv7() },
                submitter,
            ),
        ).toMatchObject({ status: "PROCESSED", version: 3 });
    });
    it("allows delete-only roles to delete Draft without granting Create or Update", async () => {
        const submitter = writers.DELETE!;
        await expect(
            run(body("DRAFT"), uuidv7(), submitter),
        ).rejects.toMatchObject({ num: 403 });
        const draft = await run(body("DRAFT"));
        await expect(
            edit(draft.id, { ...body("DRAFT"), version: 1 }, {}, submitter),
        ).rejects.toMatchObject({ num: 403 });
        await remove.execute({ id: draft.id }, { version: 1 }, submitter);
        expect(
            await DB_PRIMARY.ProductionPlanning.findByPk(draft.id),
        ).toBeNull();
    });
    it("preserves Processed immutability even with Update or Delete permission", async () => {
        const processed = await run();
        const error = { num: 409, code: "PRODUCTION_PLANNING_NOT_DRAFT" };
        await expect(
            edit(
                processed.id,
                { ...body("DRAFT"), version: 1 },
                {},
                writers.UPDATE!,
            ),
        ).rejects.toMatchObject(error);
        await expect(
            remove.execute(
                { id: processed.id },
                { version: 1 },
                writers.DELETE!,
            ),
        ).rejects.toMatchObject(error);
        expect(
            await DB_PRIMARY.ProductionPlanning.findByPk(processed.id),
        ).toMatchObject({ status: "PROCESSED", version: 1 });
    });
    it("persists complete Draft snapshots without Process metadata or bundle codes", async () => {
        const result = await run(body("DRAFT"));
        const h = await DB_PRIMARY.ProductionPlanning.findByPk(result.id);
        expect(h).toMatchObject({
            status: "DRAFT",
            yardCodeSnapshot: fixture.candidate.code,
            processIdempotencyKey: null,
            processRequestHash: null,
            processedAt: null,
        });
        const sources = await DB_PRIMARY.ProductionPlanningSource.findAll({
            where: { ProductionPlanningId: result.id },
        });
        expect(sources[0]).toMatchObject({
            ProductMasterId: productId,
            OrderId: null,
            OrderItemId: null,
            minPcsPerBundle: 4,
            maxPcsPerBundle: 6,
        });
        expect(
            await DB_PRIMARY.ProductionPlanningLane.count({
                where: { ProductionPlanningId: result.id },
            }),
        ).toBe(1);
    });
    it("deduplicates simultaneous same-key Process and rejects reuse with different content", async () => {
        const key = uuidv7(),
            data = body();
        const results = await Promise.all([run(data, key), run(data, key)]);
        expect(results[0]).toEqual(results[1]);
        expect(
            await DB_PRIMARY.ProductionPlanning.count({
                where: { YardConfigurationId: yardId },
            }),
        ).toBe(1);
        await expect(
            run({ ...data, productionDueDate: "2026-12-01" }, key),
        ).rejects.toMatchObject({
            num: 409,
            code: "PRODUCTION_PLANNING_PROCESS_KEY_CONFLICT",
        });
    });
    it.each(["CREATE", "PROCESS_DRAFT"] as const)(
        "rolls back SO counters and reserved numbers after an executed counter write fails: %s",
        async (operation) => {
            const line = await confirmedLine();
            const data = soPlanning(line, 8);
            const draft =
                operation === "PROCESS_DRAFT"
                    ? await run({ ...data, status: "DRAFT" })
                    : null;
            const beforeChildren = draft ? await childIds(draft.id) : null;
            const numbering = planningHeaderNumbering();
            const bundleName =
                P.BUNDLE_SEQUENCE_PREFIX + line.itemCode!.toUpperCase();
            const readSequences = () =>
                DB_PRIMARY.sequelize.query<{
                    name: string;
                    period: string;
                    currentValue: string;
                }>(
                    "SELECT name, period, CAST(currentValue AS CHAR) AS currentValue FROM tb_sequence" +
                        " WHERE (name = :headerName AND period = :headerPeriod) OR (name = :bundleName AND period = :bundlePeriod) ORDER BY name, period",
                    {
                        type: QueryTypes.SELECT,
                        replacements: {
                            headerName: P.HEADER_SEQUENCE_NAME,
                            headerPeriod: numbering.request.period,
                            bundleName,
                            bundlePeriod: P.BUNDLE_SEQUENCE_PERIOD,
                        },
                    },
                );
            const beforeSequences = await readSequences();
            const originalQuery = DB_PRIMARY.sequelize.query.bind(
                DB_PRIMARY.sequelize,
            );
            let affectedInsideTransaction: number | null = null;
            const querySpy = vi
                .spyOn(DB_PRIMARY.sequelize, "query")
                .mockImplementation(
                    async (sql: string, options?: QueryOptions) => {
                        const result = await originalQuery(sql, options);
                        if (
                            typeof sql === "string" &&
                            sql.startsWith(
                                "UPDATE tb_order_item SET qtyProductionPlanned",
                            )
                        ) {
                            // Execute the real write first; only a real rollback can restore this counter.
                            affectedInsideTransaction = Number(result[1]);
                            throw new Error(
                                "Injected failure after SO counter update",
                            );
                        }
                        return result;
                    },
                );
            const key = uuidv7();
            const submit = () =>
                draft
                    ? edit(
                          draft.id,
                          { ...data, version: 1 },
                          { "idempotency-key": key },
                      )
                    : run(data, key);
            try {
                await expect(submit()).rejects.toThrow(
                    "Injected failure after SO counter update",
                );
            } finally {
                querySpy.mockRestore();
            }
            expect(affectedInsideTransaction).toBe(1);
            expect((await line.reload()).qtyProductionPlanned).toBe(0);
            expect(await readSequences()).toEqual(beforeSequences);
            if (draft) {
                expect(
                    await DB_PRIMARY.ProductionPlanning.findByPk(draft.id),
                ).toMatchObject({
                    status: "DRAFT",
                    version: 1,
                    processIdempotencyKey: null,
                    processRequestHash: null,
                });
                const afterChildren = await childIds(draft.id);
                expect(afterChildren.pos).toEqual(beforeChildren!.pos);
                expect(afterChildren.lines).toEqual(beforeChildren!.lines);
                expect(afterChildren.bundles.map((b) => b.id)).toEqual(
                    beforeChildren!.bundles.map((b) => b.id),
                );
                expect(
                    afterChildren.bundles.every((b) => b.bundleCode === null),
                ).toBe(true);
            } else {
                await expectNoPlanning();
                expect(
                    await DB_PRIMARY.ProductionPlanningSource.count({
                        where: { OrderItemId: line.id },
                    }),
                ).toBe(0);
                expect(
                    await DB_PRIMARY.ProductionPlanningLane.count({
                        where: { BcResourceId: fixture.resources[0].id },
                    }),
                ).toBe(0);
            }
            expect(await submit()).toMatchObject({
                status: "PROCESSED",
                version: draft ? 2 : 1,
            });
            expect((await line.reload()).qtyProductionPlanned).toBe(8);
        },
    );
    it("rolls back header and child rows after a late bundle persistence failure", async () => {
        vi.spyOn(
            DB_PRIMARY.ProductionPlanningBundle,
            "bulkCreate",
        ).mockRejectedValueOnce(new Error("Injected late failure"));
        await expect(run()).rejects.toThrow("Injected late failure");
        expect(
            await DB_PRIMARY.ProductionPlanning.count({
                where: { YardConfigurationId: yardId },
            }),
        ).toBe(0);
        expect(
            await DB_PRIMARY.ProductionPlanningLane.count({
                where: { BcResourceId: fixture.resources[0].id },
            }),
        ).toBe(0);
    });
    it("rejects a wrong division and unavailable Lane without saving a partial header", async () => {
        const data = body();
        data.lanes[0].bundles = [
            { sourceKey: "custom", piecesCount: 6 },
            { sourceKey: "custom", piecesCount: 2 },
        ];
        await expect(run(data)).rejects.toMatchObject({ num: 400 });
        await fixture.resources[0].update({ isActiveFromBc: false });
        await expect(run()).rejects.toMatchObject({ num: 400 });
        expect(
            await DB_PRIMARY.ProductionPlanning.count({
                where: { YardConfigurationId: yardId },
            }),
        ).toBe(0);
    });
    it("processes two SOs atomically and preserves ordered quantities", async () => {
        const first = await confirmedLine(),
            second = await confirmedLine();
        const data = {
            ...body(),
            sources: [
                {
                    sourceKey: "a",
                    sourceType: "SO",
                    OrderItemId: first.id,
                    plannedQty: 8,
                },
                {
                    sourceKey: "b",
                    sourceType: "SO",
                    OrderItemId: second.id,
                    plannedQty: 8,
                },
            ],
            lanes: [
                {
                    BcResourceId: fixture.resources[0].id,
                    bundles: [
                        { sourceKey: "a", piecesCount: 4 },
                        { sourceKey: "a", piecesCount: 4 },
                        { sourceKey: "b", piecesCount: 4 },
                        { sourceKey: "b", piecesCount: 4 },
                    ],
                },
            ],
        };
        const result = await create.execute({
            body: data,
            headers: { "idempotency-key": uuidv7() },
            actorId: actor.id,
            actor,
        });
        expect(
            (await DB_PRIMARY.ProductionPlanning.findByPk(result.id))!
                .salesOrderCount,
        ).toBe(2);
        await first.reload();
        await second.reload();
        expect([
            first.quantity,
            first.qtyProductionPlanned,
            second.quantity,
            second.qtyProductionPlanned,
        ]).toEqual([8, 8, 8, 8]);
    });
    it("allows only one competing Process when remaining SO quantity fits one plan", async () => {
        const line = await confirmedLine();
        const data = {
            ...body(),
            sources: [
                {
                    sourceKey: "s",
                    sourceType: "SO",
                    OrderItemId: line.id,
                    plannedQty: 8,
                },
            ],
            lanes: [
                {
                    BcResourceId: fixture.resources[0].id,
                    bundles: [
                        { sourceKey: "s", piecesCount: 4 },
                        { sourceKey: "s", piecesCount: 4 },
                    ],
                },
            ],
        };
        const submit = () =>
            create.execute({
                body: data,
                headers: { "idempotency-key": uuidv7() },
                actorId: actor.id,
                actor,
            });
        const results = await Promise.allSettled([submit(), submit()]);
        expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
        expect(results.find((r) => r.status === "rejected")).toMatchObject({
            reason: {
                num: 409,
                code: "PRODUCTION_PLANNING_REMAINING_INSUFFICIENT",
            },
        });
        await line.reload();
        expect(line.qtyProductionPlanned).toBe(8);
        expect(
            await DB_PRIMARY.ProductionPlanning.count({
                where: { YardConfigurationId: yardId },
            }),
        ).toBe(1);
    });
    it("persists mixed SO and custom ownership without consuming quantity for custom sources", async () => {
        const line = await confirmedLine();
        const data = {
            ...body(),
            sources: [
                {
                    sourceKey: "so",
                    sourceType: "SO",
                    OrderItemId: line.id,
                    plannedQty: 8,
                },
                {
                    sourceKey: "custom",
                    sourceType: "WITHOUT_SO",
                    ProductMasterId: productId,
                    lengthMm: 2250,
                    plannedQty: 8,
                },
            ],
            lanes: [
                {
                    BcResourceId: fixture.resources[0].id,
                    bundles: [
                        { sourceKey: "so", piecesCount: 4 },
                        { sourceKey: "so", piecesCount: 4 },
                        { sourceKey: "custom", piecesCount: 4 },
                        { sourceKey: "custom", piecesCount: 4 },
                    ],
                },
            ],
        };
        const result = await create.execute({
            body: data,
            headers: { "idempotency-key": uuidv7() },
            actorId: actor.id,
            actor,
        });
        expect(
            (await DB_PRIMARY.ProductionPlanning.findByPk(result.id))!
                .sourceCategory,
        ).toBe("SALES_ORDER_CUSTOM");
        const sources = await DB_PRIMARY.ProductionPlanningSource.findAll({
            where: { ProductionPlanningId: result.id },
        });
        expect(sources.find((s) => s.sourceType === "SO")!.OrderItemId).toBe(
            line.id,
        );
        expect(
            sources.find((s) => s.sourceType === "WITHOUT_SO")!.OrderItemId,
        ).toBeNull();
        await line.reload();
        expect(line.qtyProductionPlanned).toBe(8);
    });
    it("rejects exhausted bundle numbers and rolls back without saving a planning", async () => {
        const period = captureInventoryNumbering().day;
        const product = await DB_PRIMARY.ProductMaster.findByPk(productId);
        const name =
            "pp_bundle:" + generateItemCode(product!, 2250).toUpperCase();
        const rows = await DB_PRIMARY.sequelize.query<{ currentValue: string }>(
            "SELECT currentValue FROM tb_sequence WHERE name = :name AND period = :period",
            { type: QueryTypes.SELECT, replacements: { name, period } },
        );
        try {
            await DB_PRIMARY.sequelize.query(
                "INSERT INTO tb_sequence(name, period, currentValue) VALUES (:name, :period, 9999) ON DUPLICATE KEY UPDATE currentValue = 9999",
                { replacements: { name, period } },
            );
            await expect(run()).rejects.toMatchObject({ num: 400 });
            expect(
                await DB_PRIMARY.ProductionPlanning.count({
                    where: { YardConfigurationId: yardId },
                }),
            ).toBe(0);
        } finally {
            if (rows[0])
                await DB_PRIMARY.sequelize.query(
                    "UPDATE tb_sequence SET currentValue = :value WHERE name = :name AND period = :period",
                    {
                        replacements: {
                            name,
                            period,
                            value: rows[0].currentValue,
                        },
                    },
                );
            else
                await DB_PRIMARY.sequelize.query(
                    "DELETE FROM tb_sequence WHERE name = :name AND period = :period",
                    { replacements: { name, period } },
                );
        }
    });

    const edit = (
        id: string,
        data: object,
        headers: object = {},
        submitter = actor,
    ) =>
        withPlanningPermission(
            PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING.UPDATE,
            submitter,
            () =>
                update.execute({
                    params: { id },
                    body: data,
                    headers,
                    actor: submitter,
                }),
        );
    const remove = {
        execute: (params: unknown, query: unknown, submitter = actor) =>
            withPlanningPermission(
                PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING.DELETE,
                submitter,
                () => removeUseCase.execute(params, query, submitter),
            ),
    };
    async function childIds(id: string) {
        const pos = await DB_PRIMARY.ProductionPlanningPo.findAll({
            where: { ProductionPlanningId: id },
            attributes: ["id"],
        });
        const lines = await DB_PRIMARY.ProductionPlanningPoLine.findAll({
            where: { ProductionPlanningPoId: pos.map((p) => p.id) },
            attributes: ["id"],
        });
        const bundles = await DB_PRIMARY.ProductionPlanningBundle.findAll({
            where: { ProductionPlanningPoLineId: lines.map((l) => l.id) },
            order: [["id", "ASC"]],
        });
        return {
            pos: pos.map((p) => p.id).sort(),
            lines: lines.map((l) => l.id).sort(),
            bundles,
        };
    }
    it("A5: saves a date/alias-only edit without recreating children or changing the planning code", async () => {
        const data = body("DRAFT"),
            created = await run(data),
            before = await childIds(created.id);
        const edited = {
            ...data,
            version: 1,
            productionDueDate: "2026-12-01",
            sources: data.sources.map((s) => ({ ...s, sourceKey: "renamed" })),
            lanes: data.lanes.map((l) => ({
                ...l,
                bundles: l.bundles
                    .map((b) => ({ ...b, sourceKey: "renamed" }))
                    .reverse(),
            })),
        };
        const result = await edit(created.id, edited),
            after = await childIds(created.id);
        expect(result).toEqual({ ...created, version: 2 });
        expect(after.pos).toEqual(before.pos);
        expect(after.lines).toEqual(before.lines);
        expect(after.bundles.map((b) => b.id)).toEqual(
            before.bundles.map((b) => b.id),
        );
        expect(
            (await DB_PRIMARY.ProductionPlanning.findByPk(created.id))!
                .productionDueDate,
        ).toBe("2026-12-01");
    });
    it("A5: replaces only owned children when edited quantities/division change", async () => {
        const data = body("DRAFT"),
            created = await run(data),
            before = await childIds(created.id);
        const edited = {
            ...data,
            version: 1,
            sources: data.sources.map((s) => ({ ...s, plannedQty: 6 })),
            lanes: [
                {
                    BcResourceId: fixture.resources[0].id,
                    bundles: [{ sourceKey: "custom", piecesCount: 6 }],
                },
            ],
        };
        expect(await edit(created.id, edited)).toMatchObject({
            id: created.id,
            code: created.code,
            version: 2,
        });
        const after = await childIds(created.id);
        expect(after.pos).not.toEqual(before.pos);
        expect(after.bundles).toHaveLength(1);
        expect(after.bundles[0].piecesCount).toBe(6);
        expect(after.bundles[0].bundleCode).toBeNull();
        expect(
            Number(
                (await DB_PRIMARY.ProductionPlanning.findByPk(created.id))!
                    .totalPcs,
            ),
        ).toBe(6);
    });
    it("initializes a changed Draft graph when Process replaces its allocations", async () => {
        const draftBody = body("DRAFT");
        const draft = await run(draftBody);
        const before = await childIds(draft.id);
        const result = await edit(
            draft.id,
            {
                ...draftBody,
                status: "PROCESSED",
                version: 1,
                sources: draftBody.sources.map((source) => ({
                    ...source,
                    plannedQty: 12,
                })),
                lanes: draftBody.lanes.map((lane) => ({
                    ...lane,
                    bundles: Array.from({ length: 2 }, () => ({
                        sourceKey: "custom",
                        piecesCount: 6,
                    })),
                })),
            },
            { "idempotency-key": uuidv7() },
        );
        expect(result).toMatchObject({
            id: draft.id,
            status: "PROCESSED",
            version: 2,
        });
        const after = await childIds(draft.id);
        expect(after.bundles).toHaveLength(2);
        expect(
            after.bundles.every(
                (bundle) =>
                    bundle.status === "QR_GENERATED" && !!bundle.bundleCode,
            ),
        ).toBe(true);
        expect(
            after.bundles.some((bundle) =>
                before.bundles.some((old) => old.id === bundle.id),
            ),
        ).toBe(false);
        const lane = await DB_PRIMARY.ProductionPlanningLane.findOne({
            where: { ProductionPlanningId: draft.id },
        });
        expect(lane).toMatchObject({
            plannedBundles: 2,
            stockInBundles: 0,
            reportStatus: "ON_CHECKING",
            exportStatus: "PENDING",
        });
        expect(Number(lane!.plannedPcs)).toBe(12);
        const source = await DB_PRIMARY.ProductionPlanningSource.findOne({
            where: { ProductionPlanningId: draft.id },
        });
        expect(source!.ItemId).not.toBeNull();
    });
    it("replays a processed Draft after operational changes without reinitializing retained facts", async () => {
        const draftBody = body("DRAFT");
        const draft = await run(draftBody);
        const processedBody = { ...draftBody, status: "PROCESSED", version: 1 };
        const headers = { "idempotency-key": uuidv7() };
        const result = await edit(draft.id, processedBody, headers);
        const children = await childIds(draft.id);
        const lane = await DB_PRIMARY.ProductionPlanningLane.findOne({
            where: { ProductionPlanningId: draft.id },
        });
        const gapAt = new Date("2026-11-26T01:00:00Z");
        // Model later IN/OUT/Validate state directly: writers themselves belong to A4/A6.
        await DB_PRIMARY.ProductionPlanning.update(
            {
                stockInBundles: 1,
                stockInPcs: 4,
                stockOutBundles: 1,
                notCompletedLaneCount: 1,
                reportStatus: "PARTIAL_STOCK_IN",
            },
            { where: { id: draft.id } },
        );
        await lane!.update({
            stockInBundles: 1,
            stockInPcs: 4,
            reportStatus: "NOT_COMPLETED",
            stockInValidatedAt: gapAt,
            StockInValidatedByAccountId: actor.id,
            stockInValidationNote: "retained note",
            validatedGapBundles: 1,
            validatedGapPcs: 4,
            exportStatus: "FAILED",
        });
        await DB_PRIMARY.ProductionPlanningPoLine.update(
            { stockInBundles: 1, stockInPcs: 4 },
            { where: { id: children.lines } },
        );
        await children.bundles[0].update({ status: "STOCK_OUT" });
        await children.bundles[1].update({
            status: "INVALID",
            stockInGapAt: gapAt,
        });
        const readState = async () => ({
            header: (await DB_PRIMARY.ProductionPlanning.findByPk(
                draft.id,
            ))!.get({ plain: true }),
            lane: (await lane!.reload()).get({ plain: true }),
            sources: await DB_PRIMARY.ProductionPlanningSource.findAll({
                where: { ProductionPlanningId: draft.id },
                raw: true,
                order: [["id", "ASC"]],
            }),
            lines: await DB_PRIMARY.ProductionPlanningPoLine.findAll({
                where: { id: children.lines },
                raw: true,
                order: [["id", "ASC"]],
            }),
            bundles: (await childIds(draft.id)).bundles.map((bundle) =>
                bundle.get({ plain: true }),
            ),
        });
        const before = await readState();
        await expect(edit(draft.id, processedBody, headers)).resolves.toEqual(
            result,
        );
        expect(await readState()).toEqual(before);
    });
    it("A5: Processes the same graph in place and replays the original version exactly once", async () => {
        const data = body("DRAFT"),
            created = await run(data),
            before = await childIds(created.id),
            key = uuidv7();
        const edited = { ...data, status: "PROCESSED", version: 1 },
            headers = { "idempotency-key": key };
        const sourceIdsBefore = (
            await DB_PRIMARY.ProductionPlanningSource.findAll({
                where: { ProductionPlanningId: created.id },
                attributes: ["id"],
                order: [["id", "ASC"]],
            })
        ).map((source) => source.id);
        const laneIdsBefore = (
            await DB_PRIMARY.ProductionPlanningLane.findAll({
                where: { ProductionPlanningId: created.id },
                attributes: ["id"],
                order: [["id", "ASC"]],
            })
        ).map((lane) => lane.id);
        const results = await Promise.all([
            edit(created.id, edited, headers),
            edit(created.id, edited, headers),
        ]);
        expect(results[0]).toEqual(results[1]);
        expect(results[0]).toMatchObject({ version: 2, status: "PROCESSED" });
        const after = await childIds(created.id);
        expect(after.pos).toEqual(before.pos);
        expect(after.lines).toEqual(before.lines);
        expect(after.bundles.map((b) => b.id)).toEqual(
            before.bundles.map((b) => b.id),
        );
        expect(new Set(after.bundles.map((b) => b.bundleCode)).size).toBe(2);
        const savedSources = await DB_PRIMARY.ProductionPlanningSource.findAll({
            where: { ProductionPlanningId: created.id },
        });
        const savedLanes = await DB_PRIMARY.ProductionPlanningLane.findAll({
            where: { ProductionPlanningId: created.id },
        });
        const savedLines = await DB_PRIMARY.ProductionPlanningPoLine.findAll({
            where: { id: after.lines },
        });
        expect(savedSources.every((source) => !!source.ItemId)).toBe(true);
        expect(savedSources.map((source) => source.id).sort()).toEqual(
            sourceIdsBefore,
        );
        expect(savedLanes.map((lane) => lane.id).sort()).toEqual(laneIdsBefore);
        expect(savedLanes[0]).toMatchObject({
            plannedBundles: 2,
            stockInBundles: 0,
            reportStatus: "ON_CHECKING",
            exportStatus: "PENDING",
        });
        expect(Number(savedLanes[0].plannedPcs)).toBe(8);
        expect(savedLines[0]).toMatchObject({
            plannedBundles: 2,
            stockInBundles: 0,
            stockInPcs: 0,
        });
        expect(
            after.bundles.every((bundle) => bundle.status === "QR_GENERATED"),
        ).toBe(true);
        expect(
            after.bundles.every((b) =>
                b.bundleCode?.endsWith(
                    "-" + captureInventoryNumbering().suffix,
                ),
            ),
        ).toBe(true);
        await expect(
            edit(
                created.id,
                { ...edited, productionDueDate: "2026-12-01" },
                headers,
            ),
        ).rejects.toMatchObject({
            num: 409,
            code: "PRODUCTION_PLANNING_PROCESS_KEY_CONFLICT",
        });
        await expect(
            edit(
                created.id,
                { ...edited, version: 2 },
                { "idempotency-key": uuidv7() },
            ),
        ).rejects.toMatchObject({
            num: 409,
            code: "PRODUCTION_PLANNING_NOT_DRAFT",
        });
    });
    it("A5: increments only the final edited SO quantity rather than the old Draft quantity", async () => {
        const line = await confirmedLine(),
            data = {
                ...body("DRAFT"),
                sources: [
                    {
                        sourceKey: "s",
                        sourceType: "SO",
                        OrderItemId: line.id,
                        plannedQty: 8,
                    },
                ],
                lanes: [
                    {
                        BcResourceId: fixture.resources[0].id,
                        bundles: [
                            { sourceKey: "s", piecesCount: 4 },
                            { sourceKey: "s", piecesCount: 4 },
                        ],
                    },
                ],
            };
        const created = await create.execute({
            body: data,
            headers: {},
            actorId: actor.id,
            actor,
        });
        const edited = {
            ...data,
            status: "PROCESSED",
            version: 1,
            sources: data.sources.map((s) => ({ ...s, plannedQty: 4 })),
            lanes: [
                {
                    BcResourceId: fixture.resources[0].id,
                    bundles: [{ sourceKey: "s", piecesCount: 4 }],
                },
            ],
        };
        const headers = { "idempotency-key": uuidv7() };
        const results = await Promise.all([
            edit(created.id, edited, headers),
            edit(created.id, edited, headers),
        ]);
        expect(results[0]).toEqual(results[1]);
        await line.reload();
        expect(line.quantity).toBe(8);
        expect(line.qtyProductionPlanned).toBe(4);
    });
    it("A5: rolls back replacement, header revision and Process metadata on a late failure", async () => {
        const data = body("DRAFT"),
            created = await run(data),
            before = await childIds(created.id);
        vi.spyOn(
            DB_PRIMARY.ProductionPlanningBundle,
            "bulkCreate",
        ).mockRejectedValueOnce(new Error("Injected replacement failure"));
        await expect(
            edit(
                created.id,
                {
                    ...data,
                    version: 1,
                    status: "PROCESSED",
                    sources: data.sources.map((s) => ({ ...s, plannedQty: 6 })),
                    lanes: [
                        {
                            BcResourceId: fixture.resources[0].id,
                            bundles: [{ sourceKey: "custom", piecesCount: 6 }],
                        },
                    ],
                },
                { "idempotency-key": uuidv7() },
            ),
        ).rejects.toThrow("Injected replacement failure");
        expect(
            await DB_PRIMARY.ProductionPlanning.findByPk(created.id),
        ).toMatchObject({
            version: 1,
            status: "DRAFT",
            processIdempotencyKey: null,
            processRequestHash: null,
        });
        const after = await childIds(created.id);
        expect(after.pos).toEqual(before.pos);
        expect(after.bundles.map((b) => b.id)).toEqual(
            before.bundles.map((b) => b.id),
        );
        expect(after.bundles.every((b) => b.bundleCode === null)).toBe(true);
    });
    it("A5: rejects one of two concurrent saves of the same original Draft version", async () => {
        const data = body("DRAFT"),
            created = await run(data);
        const outcomes = await Promise.allSettled([
            edit(created.id, {
                ...data,
                version: 1,
                productionDueDate: "2026-11-26",
            }),
            edit(created.id, {
                ...data,
                version: 1,
                productionDueDate: "2026-11-27",
            }),
        ]);
        expect(outcomes.filter((r) => r.status === "fulfilled")).toHaveLength(
            1,
        );
        expect(outcomes.find((r) => r.status === "rejected")).toMatchObject({
            reason: { num: 409, code: "PRODUCTION_PLANNING_CHANGED" },
        });
        expect(
            (await DB_PRIMARY.ProductionPlanning.findByPk(created.id))!.version,
        ).toBe(2);
    });
    it("A5: serializes Process against Delete without resurrection or deletion after Process", async () => {
        const data = body("DRAFT"),
            created = await run(data);
        const outcomes = await Promise.allSettled([
            edit(
                created.id,
                { ...data, version: 1, status: "PROCESSED" },
                { "idempotency-key": uuidv7() },
            ),
            remove.execute({ id: created.id }, { version: 1 }, actor),
        ]);
        expect(outcomes.filter((r) => r.status === "fulfilled")).toHaveLength(
            1,
        );
        const h = await DB_PRIMARY.ProductionPlanning.findByPk(created.id);
        if (h) expect(h).toMatchObject({ status: "PROCESSED", version: 2 });
        else
            expect(
                await DB_PRIMARY.ProductionPlanningSource.count({
                    where: { ProductionPlanningId: created.id },
                }),
            ).toBe(0);
    });
    it("A5: deletes an invalid Draft, rejects stale Delete and returns 404 on a repeated Delete", async () => {
        const created = await run(body("DRAFT"));
        await fixture.resources[0].update({ isActiveFromBc: false });
        await expect(
            remove.execute({ id: created.id }, { version: 2 }, actor),
        ).rejects.toMatchObject({ num: 409 });
        await remove.execute({ id: created.id }, { version: 1 }, actor);
        expect(
            await DB_PRIMARY.ProductionPlanning.findByPk(created.id),
        ).toBeNull();
        expect(
            await DB_PRIMARY.ProductionPlanningLane.count({
                where: { ProductionPlanningId: created.id },
            }),
        ).toBe(0);
        await expect(
            remove.execute({ id: created.id }, { version: 1 }, actor),
        ).rejects.toMatchObject({ num: 404 });
    });
    it("A5: accepts a different Yard while replacing the old owned Lane graph", async () => {
        const created = await run(body("DRAFT"));
        const other = await createYardFixture(
            "M" + uuidv7().replace(/-/g, "").slice(-12),
        );
        try {
            const yardData = yardCreateBody(other);
            yardData.lanes.forEach((l) => {
                l.capacityMeters = 100;
            });
            const otherYard = (
                await createYardConfigurationUseCase.execute({
                    data: yardData,
                    accountId: actor.id,
                })
            ).id;
            await edit(created.id, {
                ...body("DRAFT"),
                version: 1,
                YardConfigurationId: otherYard,
                lanes: [
                    {
                        BcResourceId: other.resources[0].id,
                        bundles: [
                            { sourceKey: "custom", piecesCount: 4 },
                            { sourceKey: "custom", piecesCount: 4 },
                        ],
                    },
                ],
            });
            expect(
                await DB_PRIMARY.ProductionPlanning.findByPk(created.id),
            ).toMatchObject({ YardConfigurationId: otherYard, version: 2 });
            expect(
                await DB_PRIMARY.ProductionPlanningLane.findOne({
                    where: { ProductionPlanningId: created.id },
                }),
            ).toMatchObject({ BcResourceId: other.resources[0].id });
        } finally {
            await removePlanningReadGraphs([created.id]);
            await removeYardFixtures([other.candidate.id]);
        }
    });

    it("A5: retains two regular POs and each physical Lane under one shared Extra PO", async () => {
        await DB_PRIMARY.YardLaneConfiguration.update(
            { capacityMeters: 10 },
            {
                where: {
                    YardConfigurationId: yardId,
                    BcResourceId: fixture.resources.map(
                        (r: { id: string }) => r.id,
                    ),
                },
            },
        );
        const regular = body("DRAFT"),
            data = {
                ...regular,
                sources: [
                    ...regular.sources,
                    ...[0, 1].map((index) => ({
                        sourceKey: "extra-" + index,
                        sourceType: "EXTRA",
                        ProductMasterId: productId,
                        lengthMm: 1000,
                        plannedQty: 1,
                    })),
                ],
                lanes: [0, 1].map((index) => ({
                    BcResourceId: fixture.resources[index].id,
                    bundles: [
                        { sourceKey: "custom", piecesCount: 4 },
                        { sourceKey: "extra-" + index, piecesCount: 1 },
                    ],
                })),
            };
        const created = await run(data),
            before = await childIds(created.id);
        expect(before.pos).toHaveLength(3);
        await edit(
            created.id,
            { ...data, status: "PROCESSED", version: 1 },
            { "idempotency-key": uuidv7() },
        );
        const after = await childIds(created.id);
        expect(after.pos).toEqual(before.pos);
        expect(after.lines).toEqual(before.lines);
        expect(after.bundles.map((b) => b.id)).toEqual(
            before.bundles.map((b) => b.id),
        );
        expect(after.bundles.every((b) => b.bundleCode !== null)).toBe(true);
        const pos = await DB_PRIMARY.ProductionPlanningPo.findAll({
            where: { ProductionPlanningId: created.id },
        });
        const regularPos = pos.filter((po) => po.poType === "REGULAR");
        const extraPos = pos.filter((po) => po.poType === "EXTRA");
        expect(regularPos).toHaveLength(2);
        expect(extraPos).toHaveLength(1);
        expect(extraPos[0].ProductionPlanningLaneId).toBeNull();
        const lanes = await DB_PRIMARY.ProductionPlanningLane.findAll({
            where: { ProductionPlanningId: created.id },
        });
        const lines = await DB_PRIMARY.ProductionPlanningPoLine.findAll({
            where: { ProductionPlanningPoId: before.pos },
        });
        const sources = await DB_PRIMARY.ProductionPlanningSource.findAll({
            where: { ProductionPlanningId: created.id },
        });
        expect(lanes).toHaveLength(2);
        expect(lanes.map((lane) => lane.BcResourceId).sort()).toEqual(
            fixture.resources.map((r: { id: string }) => r.id).sort(),
        );
        expect(lines).toHaveLength(4);
        const regularSources = sources.filter(
            (s) => s.sourceType === "WITHOUT_SO",
        );
        expect(regularSources).toHaveLength(1);
        expect(sources.filter((s) => s.sourceType === "EXTRA")).toHaveLength(2);
        const extraLines = lines.filter(
            (l) => l.ProductionPlanningPoId === extraPos[0].id,
        );
        expect(extraLines).toHaveLength(2);
        expect(
            extraLines.every((line) =>
                sources.some(
                    (source) =>
                        source.id === line.ProductionPlanningSourceId &&
                        source.sourceType === "EXTRA",
                ),
            ),
        ).toBe(true);
        expect(
            new Set(extraLines.map((l) => l.ProductionPlanningSourceId)).size,
        ).toBe(2);
        for (const lane of lanes) {
            const po = regularPos.find(
                (p) => p.ProductionPlanningLaneId === lane.id,
            )!;
            expect(po).toBeDefined();
            const regularLines = lines.filter(
                (l) => l.ProductionPlanningPoId === po.id,
            );
            expect(regularLines).toHaveLength(1);
            expect(regularLines[0]).toMatchObject({
                ProductionPlanningLaneId: lane.id,
                ProductionPlanningSourceId: regularSources[0].id,
                allocatedQty: 4,
            });
            const extraLine = extraLines.filter(
                (l) => l.ProductionPlanningLaneId === lane.id,
            );
            expect(extraLine).toHaveLength(1);
            expect(extraLine[0].allocatedQty).toBe(1);
        }
        expect(after.bundles).toHaveLength(4);
        for (const line of lines) {
            const bundles = after.bundles.filter(
                (b) => b.ProductionPlanningPoLineId === line.id,
            );
            expect(bundles).toHaveLength(1);
            expect(bundles[0].piecesCount).toBe(line.allocatedQty);
        }
        expect(new Set(after.bundles.map((b) => b.bundleCode)).size).toBe(4);
        expect(
            await DB_PRIMARY.ProductionPlanning.findByPk(created.id),
        ).toMatchObject({
            laneCount: 2,
            totalPcs: 10,
            totalBundles: 4,
            totalLengthMm: 20000,
        });
    });

    it("persists 251 Draft bundles and Processes the retained graph across code-assignment chunks", async () => {
        await setLaneCapacity(4000);
        const data = body("DRAFT");
        data.sources[0].plannedQty = 1506;
        data.lanes[0].bundles = Array.from({ length: 251 }, () => ({
            sourceKey: "custom",
            piecesCount: 6,
        }));
        const created = await run(data);
        const before = await childIds(created.id);
        expect(before.bundles).toHaveLength(251);
        expect(before.pos).toHaveLength(1);
        expect(before.lines).toHaveLength(1);
        expect(
            before.bundles.every(
                (b) => b.bundleCode === null && b.piecesCount === 6,
            ),
        ).toBe(true);
        await edit(
            created.id,
            { ...data, status: "PROCESSED", version: 1 },
            { "idempotency-key": uuidv7() },
        );
        const after = await childIds(created.id);
        expect(after.pos).toEqual(before.pos);
        expect(after.lines).toEqual(before.lines);
        expect(after.bundles.map((b) => b.id)).toEqual(
            before.bundles.map((b) => b.id),
        );
        expect(after.bundles).toHaveLength(251);
        const source = await DB_PRIMARY.ProductionPlanningSource.findOne({
            where: { ProductionPlanningId: created.id },
        });
        expect(source).toMatchObject({ plannedQty: 1506, lengthMm: 2250 });
        const codePrefix = source!.itemCodeSnapshot + "-";
        expect(
            after.bundles.every(
                (b) =>
                    typeof b.bundleCode === "string" &&
                    b.bundleCode.startsWith(codePrefix) &&
                    /^\d{4}-\d{6}$/.test(b.bundleCode.slice(codePrefix.length)),
            ),
        ).toBe(true);
        expect(new Set(after.bundles.map((b) => b.bundleCode)).size).toBe(251);
        const numbers = after.bundles
            .map((b) =>
                Number(b.bundleCode!.slice(codePrefix.length).split("-")[0]),
            )
            .sort((a, b) => a - b);
        expect(
            numbers.every(
                (n) => Number.isSafeInteger(n) && n >= 1000 && n <= 9999,
            ),
        ).toBe(true);
        expect(numbers).toEqual(
            Array.from({ length: 251 }, (_, index) => numbers[0] + index),
        );
        expect(after.bundles.reduce((sum, b) => sum + b.piecesCount, 0)).toBe(
            1506,
        );
        expect(
            await DB_PRIMARY.ProductionPlanning.findByPk(created.id),
        ).toMatchObject({
            status: "PROCESSED",
            version: 2,
            totalPcs: 1506,
            totalBundles: 251,
            totalLengthMm: 3388500,
        });
        expect(
            await DB_PRIMARY.ProductionPlanningPoLine.findByPk(after.lines[0]),
        ).toMatchObject({ allocatedQty: 1506 });
    });

    it("A5: restricts deletion of a referenced SO line and deletes only the owned Draft", async () => {
        const line = await confirmedLine(),
            data = {
                ...body("DRAFT"),
                sources: [
                    {
                        sourceKey: "s",
                        sourceType: "SO",
                        OrderItemId: line.id,
                        plannedQty: 8,
                    },
                ],
                lanes: [
                    {
                        BcResourceId: fixture.resources[0].id,
                        bundles: [
                            { sourceKey: "s", piecesCount: 4 },
                            { sourceKey: "s", piecesCount: 4 },
                        ],
                    },
                ],
            };
        const created = await create.execute({
            body: data,
            headers: {},
            actorId: actor.id,
            actor,
        });
        await expect(
            DB_PRIMARY.OrderItem.destroy({ where: { id: line.id } }),
        ).rejects.toMatchObject({ name: "SequelizeForeignKeyConstraintError" });
        await remove.execute({ id: created.id }, { version: 1 }, actor);
        expect(await DB_PRIMARY.OrderItem.findByPk(line.id)).toMatchObject({
            quantity: 8,
            qtyProductionPlanned: 0,
        });
        expect(
            await DB_PRIMARY.OrderItem.destroy({ where: { id: line.id } }),
        ).toBe(1);
    });

    async function eligibleMonitorLine() {
        const line = await confirmedLine();
        await DB_PRIMARY.Order.update(
            { firstConfirmedAt: new Date() },
            { where: { id: line.OrderId } },
        );
        return line;
    }
    const soPlanning = (
        line: { id: string },
        qty: number,
        status: "DRAFT" | "PROCESSED" = "PROCESSED",
    ) => ({
        ...body(status),
        sources: [
            {
                sourceKey: "s",
                sourceType: "SO",
                OrderItemId: line.id,
                plannedQty: qty,
            },
        ],
        lanes: [
            {
                BcResourceId: fixture.resources[0].id,
                bundles:
                    qty === 8
                        ? [
                              { sourceKey: "s", piecesCount: 4 },
                              { sourceKey: "s", piecesCount: 4 },
                          ]
                        : [{ sourceKey: "s", piecesCount: qty }],
            },
        ],
    });
    it("A6: excludes legacy confirmed SOs until a first-confirmation timestamp exists", async () => {
        const line = await confirmedLine(),
            order = (await DB_PRIMARY.Order.findByPk(line.OrderId))!;
        expect(order.firstConfirmedAt).toBeNull();
        await expect(
            monitorOverview.execute({ id: line.OrderId }, {}, monitorActor),
        ).rejects.toMatchObject({ num: 404 });
        await expect(
            monitorLines.execute({ id: line.OrderId }, {}, monitorActor),
        ).rejects.toMatchObject({ num: 404 });
        expect(
            (
                await monitorList.execute(
                    { search: order.orderCode },
                    monitorActor,
                )
            ).records,
        ).toEqual([]);
    });
    it("A6: preserves Monitor history independently of the current SO status", async () => {
        const line = await eligibleMonitorLine();
        await DB_PRIMARY.Order.update(
            { status: "order_cancelled" },
            { where: { id: line.OrderId } },
        );
        expect(
            await monitorOverview.execute(
                { id: line.OrderId },
                {},
                monitorActor,
            ),
        ).toMatchObject({
            status: "order_cancelled",
            panelLineCount: 1,
            notPlannedLineCount: 1,
            planningStatus: "NOT_PLANNED",
        });
        const order = (await DB_PRIMARY.Order.findByPk(line.OrderId))!;
        expect(
            (
                await monitorList.execute(
                    { search: order.orderCode },
                    monitorActor,
                )
            ).records,
        ).toHaveLength(1);
    });
    it("A6: reconciles cross-plan allocations and preserves snapshot labels after Yard availability changes", async () => {
        const line = await eligibleMonitorLine(),
            data = soPlanning(line, 4);
        const first = await create.execute({
            body: data,
            headers: { "idempotency-key": uuidv7() },
            actorId: actor.id,
            actor,
        });
        const second = await create.execute({
            body: data,
            headers: { "idempotency-key": uuidv7() },
            actorId: actor.id,
            actor,
        });
        await fixture.resources[0].update({ isActiveFromBc: false });
        await DB_PRIMARY.YardConfiguration.update(
            { status: "INACTIVE" },
            { where: { id: yardId } },
        );
        const result = await monitorLines.execute(
            { id: line.OrderId },
            {},
            monitorActor,
        );
        expect(result.records[0]).toMatchObject({
            quantity: 8,
            qtyProductionPlanned: 8,
            qtyRemainingToPlan: 0,
            planningStatus: "FULL",
        });
        expect(
            new Set(result.records[0].allocations.map((a) => a.planningId)),
        ).toEqual(new Set([first.id, second.id]));
        expect(
            result.records[0].allocations.map((a) => a.allocatedQty),
        ).toEqual([4, 4]);
        expect(
            result.records[0].allocations.every(
                (a) =>
                    a.yardCode === fixture.candidate.code &&
                    a.bcProdOrderNo === null,
            ),
        ).toBe(true);
    });
    it("A6: excludes Draft/custom allocations and returns valid empty filtered/out-of-range pages", async () => {
        const line = await eligibleMonitorLine();
        await create.execute({
            body: soPlanning(line, 8, "DRAFT"),
            headers: {},
            actorId: actor.id,
            actor,
        });
        await run(body("PROCESSED"));
        const result = await monitorLines.execute(
            { id: line.OrderId },
            {},
            monitorActor,
        );
        expect(result.records[0]).toMatchObject({
            qtyProductionPlanned: 0,
            allocations: [],
        });
        expect(
            await monitorLines.execute(
                { id: line.OrderId },
                { itemCode: "NO-MATCH" },
                monitorActor,
            ),
        ).toMatchObject({ count: 0, records: [], pageNum: 0 });
        expect(
            await monitorLines.execute(
                { id: line.OrderId },
                { page: 2 },
                monitorActor,
            ),
        ).toMatchObject({ count: 1, records: [], pageNum: 1 });
    });
    it("A6: classifies a Full/Not Planned mixture as Partial and filters before pagination", async () => {
        const orders = await createTestOrder(
            {
                projectId,
                accountId: customerAccountId,
                truckId,
                panelProductId: productId,
            },
            {
                items: [
                    {
                        ProductMasterId: productId,
                        lengthMm: 2250,
                        quantity: 8,
                        displayOrder: 1,
                    },
                    {
                        ProductMasterId: productId,
                        lengthMm: 3000,
                        quantity: 8,
                        displayOrder: 2,
                    },
                ],
            },
        );
        const orderId = orders[0].id;
        await DB_PRIMARY.Order.update(
            { status: "order_confirmed", firstConfirmedAt: new Date() },
            { where: { id: orderId } },
        );
        const items = await DB_PRIMARY.OrderItem.findAll({
            where: { OrderId: orderId },
            order: [["displayOrder", "ASC"]],
        });
        const product = (await DB_PRIMARY.ProductMaster.findByPk(productId))!;
        for (const item of items)
            await item.update({
                itemCode: generateItemCode(product, item.lengthMm),
            });
        await create.execute({
            body: soPlanning(items[0], 8),
            headers: { "idempotency-key": uuidv7() },
            actorId: actor.id,
            actor,
        });
        const order = (await DB_PRIMARY.Order.findByPk(orderId))!;
        const page = await monitorList.execute(
            { search: order.orderCode, planningStatus: "PARTIAL" },
            monitorActor,
        );
        expect(page).toMatchObject({
            count: 1,
            records: [
                {
                    panelLineCount: 2,
                    fullLineCount: 1,
                    partialLineCount: 0,
                    notPlannedLineCount: 1,
                    planningStatus: "PARTIAL",
                },
            ],
        });
        expect(
            (
                await monitorList.execute(
                    { search: order.orderCode, planningStatus: "FULL" },
                    monitorActor,
                )
            ).count,
        ).toBe(0);
        expect(
            await monitorLines.execute(
                { id: orderId },
                { planningStatus: "FULL", pageSize: 1 },
                monitorActor,
            ),
        ).toMatchObject({
            count: 1,
            records: [{ id: items[0].id }],
            pageSize: 1,
        });
    });
    it("A6: preserves eligible SOs when current Project labels disappear", async () => {
        const line = await eligibleMonitorLine();
        try {
            await DB_PRIMARY.Project.update(
                { deletedAt: new Date() },
                { where: { id: projectId } },
            );
            expect(
                await monitorOverview.execute(
                    { id: line.OrderId },
                    {},
                    monitorActor,
                ),
            ).toMatchObject({ Project: null, panelLineCount: 1 });
        } finally {
            await DB_PRIMARY.Project.update(
                { deletedAt: null },
                { where: { id: projectId }, paranoid: false },
            );
        }
    });
    it("A6: rejects inconsistent persisted counters without inventing allocations or remaining", async () => {
        const line = await eligibleMonitorLine();
        await line.update({ qtyProductionPlanned: 4 });
        await expect(
            monitorLines.execute({ id: line.OrderId }, {}, monitorActor),
        ).rejects.toMatchObject({ num: 500 });
    });

    it("A6: requires PANEL membership even when firstConfirmedAt is populated", async () => {
        const line = await eligibleMonitorLine(),
            order = (await DB_PRIMARY.Order.findByPk(line.OrderId))!;
        await DB_PRIMARY.OrderItem.destroy({ where: { id: line.id } });
        await expect(
            monitorOverview.execute({ id: line.OrderId }, {}, monitorActor),
        ).rejects.toMatchObject({ num: 404 });
        await expect(
            monitorLines.execute({ id: line.OrderId }, {}, monitorActor),
        ).rejects.toMatchObject({ num: 404 });
        expect(
            (
                await monitorList.execute(
                    { search: order.orderCode },
                    monitorActor,
                )
            ).count,
        ).toBe(0);
    });
});
