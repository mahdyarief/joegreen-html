import config from "../../../../src/config/AllConfig";
import { withPlanningPermission } from "../../../fixtures/productionPlanning";
import type { PlanningReadActor } from "../../../../src/usecases/productionPlanning/PlanningReadAccess";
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
    createTestCustomer,
    createTestProject,
    createTestProjectBsoSetup,
    createTestCustomerAccount,
    ensureProjectBsoMappingsForOrderItems,
    enableSelfCollectionForProjectProducts,
    createTestOrder,
    clearOrderTestState,
    createTestRole,
    assignPermissionsToRoleBulk,
    ROLE_ID,
} from "../../../fixtures";
import {
    createYardFixture,
    yardCreateBody,
    removeYardFixtures,
} from "../../../fixtures/yardConfiguration";
import {
    createPlanningReadGraph,
    removePlanningReadGraphs,
} from "../../../fixtures/productionPlanning";
import { createYardConfigurationUseCase } from "../../../../src/usecases/yardConfiguration/CreateYardConfigurationUseCase";
import { getProductionPlanningUseCase as detail } from "../../../../src/usecases/productionPlanning/GetProductionPlanningUseCase";
import { listProductionPlanningBundlesUseCase as bundles } from "../../../../src/usecases/productionPlanning/ListProductionPlanningBundlesUseCase";
import { getProductionPlanningEditDataUseCase as editUseCase } from "../../../../src/usecases/productionPlanning/GetProductionPlanningEditDataUseCase";
import { PERMISSION_CODE } from "../../../../src/constants/permissions";
import { trackBackgroundEffects } from "../../../mocks/TrackBackgroundEffects";

const edit = {
    execute: (params: unknown, query: unknown, actor?: PlanningReadActor) =>
        withPlanningPermission(
            PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING.UPDATE,
            actor,
            () => editUseCase.execute(params, query, actor),
        ),
};
describe("planning A3 saved graph integration", () => {
    let previousRbac: boolean;
    let actor: { id: string; RoleId: string },
        reader: { id: string; RoleId: string };
    let productId: string, uploadId: string | null;
    let fixture: Awaited<ReturnType<typeof createYardFixture>>;
    let graph: Awaited<ReturnType<typeof createPlanningReadGraph>>;
    let yardId: string;
    let displayAccountId: string;
    let soCustomer: Awaited<ReturnType<typeof createTestCustomer>>;
    let soProject: Awaited<ReturnType<typeof createTestProject>>;
    let soBso: Awaited<ReturnType<typeof createTestProjectBsoSetup>>;
    let soAccount: Awaited<ReturnType<typeof createTestCustomerAccount>>;
    let effects: ReturnType<typeof trackBackgroundEffects>;
    const accountIds: string[] = [],
        roleIds: string[] = [],
        planningIds: string[] = [];
    beforeAll(async () => {
        effects = trackBackgroundEffects();
        previousRbac = config.env.RBAC_ENFORCEMENT;
        config.env.RBAC_ENFORCEMENT = true;
        actor = {
            id: (await createTestInternalAccount()).id,
            RoleId: ROLE_ID.ADMIN,
        };
        accountIds.push(actor.id);
        displayAccountId = (await createTestInternalAccount()).id;
        accountIds.push(displayAccountId);
        const role = await createTestRole();
        roleIds.push(role.id);
        const permission = await DB_PRIMARY.Permission.findOne({
            where: { code: PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING.READ },
        });
        if (!permission) throw new Error("Missing seeded planning permission");
        await assignPermissionsToRoleBulk([
            { RoleId: role.id, PermissionId: permission.id },
        ]);
        reader = {
            id: (await createTestInternalAccount({ RoleId: role.id })).id,
            RoleId: role.id,
        };
        accountIds.push(reader.id);
        const product = await createTestPanelProduct({
            thicknessMm: 100,
            diameterMm: 64,
            widthMm: 760,
            dryWeightPerM2: 79,
            panelType: "XS",
            lengthStepMm: 50,
        });
        productId = product.id;
        uploadId = (await DB_PRIMARY.ProductMaster.findByPk(productId))!
            .ImageUploadId;
        // Shared read-only SO masters; mutable orders are cleared after their graphs.
        soCustomer = await createTestCustomer();
        soBso = await createTestProjectBsoSetup(soCustomer.id);
        soProject = await createTestProject(soCustomer.id, {
            BcBlanketSalesOrderId: soBso.bso.id,
        });
        soAccount = await createTestCustomerAccount(soCustomer.id, {
            ProjectIds: [soProject.id],
        });
        accountIds.push(soAccount.id);
        // Metadata reads do not depend on truck configuration. Use a valid
        // self-collection SO with suite-owned product eligibility instead.
        await ensureProjectBsoMappingsForOrderItems(soProject.id, [
            { ProductMasterId: productId, lengthMm: 2250, quantity: 20 },
        ]);
        await enableSelfCollectionForProjectProducts(soProject.id, [productId]);
        await effects.drain();
        effects.restore();
    });
    beforeEach(async () => {
        effects = trackBackgroundEffects();
        fixture = await createYardFixture(
            "M" + uuidv7().replace(/-/g, "").slice(-12),
        );
        const body = yardCreateBody(fixture);
        body.lanes.forEach((l) => {
            l.capacityMeters = 100;
        });
        yardId = (
            await createYardConfigurationUseCase.execute({
                data: body,
                accountId: actor.id,
            })
        ).id;
        graph = await createPlanningReadGraph(
            yardId,
            actor.id,
            productId,
            fixture.resources[0].id,
        );
        planningIds.push(graph.header.id);
    });
    afterEach(async () => {
        await effects.drain();
        vi.restoreAllMocks();
        await removePlanningReadGraphs(planningIds.splice(0));
        if (soProject) await clearOrderTestState([soProject.id]);
        if (fixture) await removeYardFixtures([fixture.candidate.id]);
    });
    afterAll(async () => {
        await effects.drain();
        effects.restore();
        config.env.RBAC_ENFORCEMENT = previousRbac;
        if (productId)
            await DB_PRIMARY.ProductMaster.destroy({
                where: { id: productId },
                force: true,
            });
        if (uploadId)
            await DB_PRIMARY.Upload.destroy({ where: { id: uploadId } });
        await DB_PRIMARY.Account.destroy({
            where: { id: accountIds },
            force: true,
        });
        await DB_PRIMARY.RolePermission.destroy({ where: { RoleId: roleIds } });
        await DB_PRIMARY.Role.destroy({ where: { id: roleIds }, force: true });
        if (soProject)
            await DB_PRIMARY.Project.destroy({
                where: { id: soProject.id },
                force: true,
            });
        if (soBso) {
            await DB_PRIMARY.BcBlanketSalesOrderLine.destroy({
                where: { documentNo: soBso.bso.no },
            });
            await DB_PRIMARY.BcBlanketSalesOrder.destroy({
                where: { id: soBso.bso.id },
            });
            await DB_PRIMARY.Item.destroy({ where: { id: soBso.item.id } });
            await DB_PRIMARY.ProductMaster.destroy({
                where: { id: soBso.product.id },
                force: true,
            });
        }
        if (soCustomer)
            await DB_PRIMARY.Customer.destroy({
                where: { id: soCustomer.id },
                force: true,
            });
    });
    it("reads saved snapshots, exact summaries and complete graph using five SELECTs", async () => {
        await detail.execute({ id: graph.header.id }, {}, actor);
        const query = vi.spyOn(DB_PRIMARY.sequelize, "query");
        const result = await detail.execute({ id: graph.header.id }, {}, actor);
        expect(query).toHaveBeenCalledTimes(5);
        expect(result.lanes).toEqual([
            {
                id: graph.lane.id,
                BcResourceId: graph.lane.BcResourceId,
                laneCode: "SAVED-LANE",
                capacityMm: 100000,
                usedMm: 18000,
                balanceMm: 82000,
            },
        ]);
        expect(result.sources[0]).toMatchObject({
            concreteVolumeM3: "0.456000",
            dryWeightPerM2: "79.00",
            Project: null,
            Customer: null,
        });
        expect(result.poLines[0]).toMatchObject({
            allocatedQty: 8,
            bundleCount: 2,
        });
        expect(result).not.toHaveProperty("processRequestHash");
        expect(result).not.toHaveProperty("processIdempotencyKey");
    });
    it("hydrates grouped Edit data in five SELECTs without reading individual bundles", async () => {
        await edit.execute({ id: graph.header.id }, {}, actor);
        const query = vi.spyOn(DB_PRIMARY.sequelize, "query");
        const result = await edit.execute({ id: graph.header.id }, {}, actor);
        expect(query).toHaveBeenCalledTimes(5);
        expect(result.validation).toEqual({ requiresReset: false, issues: [] });
        expect(result.current.salesOrders).toEqual([]); // This graph is WITHOUT_SO-only.
        expect(result.draft.bundleGroups).toEqual([
            {
                ProductionPlanningSourceId: graph.source.id,
                ProductionPlanningLaneId: graph.lane.id,
                piecesCount: 4,
                bundleCount: 2,
            },
        ]);
        expect(result.current.concreteVolumeM3).toBe("0.456000");
    });
    it("hydrates SO dates/Customer Code in five SELECTs and retains ineligible saved sources", async () => {
        const [order] = await createTestOrder(
            {
                projectId: soProject.id,
                accountId: soAccount.id,
                truckId: "", // Unused by the existing SELF_COLLECTION fixture path.
                panelProductId: productId,
            },
            {
                fulfillmentMethod: "SELF_COLLECTION",
                items: [
                    {
                        ProductMasterId: productId,
                        lengthMm: 2250,
                        quantity: 20,
                    },
                ],
            },
        );
        await effects.drain();
        const orderLine = await DB_PRIMARY.OrderItem.findOne({
            where: { OrderId: order.id },
        });
        if (!orderLine) throw new Error("Missing fixture SO line");
        await DB_PRIMARY.Order.update(
            {
                status: "order_confirmed",
                deliveryStartDate: "2026-11-24",
                deliveryEndDate: "2026-11-30",
            },
            { where: { id: order.id } },
        );
        await graph.source.update({
            sourceType: "SO",
            OrderId: order.id,
            OrderItemId: orderLine.id,
            itemCodeSnapshot: orderLine.itemCode!,
        });
        await graph.header.update({
            sourceCategory: "SALES_ORDER_ONLY",
            salesOrderCount: 1,
        });
        // Warm the existing permission cache before asserting the hydration query budget.
        await edit.execute({ id: graph.header.id }, {}, actor);
        const query = vi.spyOn(DB_PRIMARY.sequelize, "query");
        const result = await edit.execute({ id: graph.header.id }, {}, actor);
        expect(query).toHaveBeenCalledTimes(5);
        query.mockRestore();
        expect(result.current.salesOrders).toEqual([
            {
                id: order.id,
                deliveryStartDate: "2026-11-24",
                deliveryEndDate: "2026-11-30",
                customerRegistrationNumber: soCustomer.registrationNumber,
            },
        ]);
        expect(result.draft.sources[0]).toMatchObject({
            OrderId: order.id,
            plannedQty: 8,
        });
        await DB_PRIMARY.Order.update(
            {
                status: "order_cancelled",
                deliveryStartDate: "2026-12-01",
                deliveryEndDate: "2026-12-05",
            },
            { where: { id: order.id } },
        );
        const changed = await edit.execute({ id: graph.header.id }, {}, actor);
        expect(changed.current.salesOrders[0]).toMatchObject({
            id: order.id,
            deliveryStartDate: "2026-12-01",
        });
        expect(changed.draft.sources[0]).toMatchObject({
            OrderId: order.id,
            plannedQty: 8,
        });
        expect(changed.validation.requiresReset).toBe(true);
    });

    it("keeps the planning visible when its creator label is soft-deleted", async () => {
        await graph.header.update({ CreatedByAccountId: displayAccountId });
        await DB_PRIMARY.Account.destroy({ where: { id: displayAccountId } });
        const result = await detail.execute(
            { id: graph.header.id },
            {},
            reader,
        );
        expect(result.id).toBe(graph.header.id);
        expect(result.CreatedByAccount).toBeNull();
        expect(result.sources).toHaveLength(1);
    });
    it("preserves snapshot history when the master Yard/Resource becomes unavailable", async () => {
        await DB_PRIMARY.YardConfiguration.update(
            { status: "INACTIVE" },
            { where: { id: yardId } },
        );
        await fixture.resources[0].update({ isActiveFromBc: false });
        const saved = await detail.execute({ id: graph.header.id }, {}, reader);
        expect(saved.lanes[0].capacityMm).toBe(100000);
        const result = await edit.execute({ id: graph.header.id }, {}, actor);
        expect(result.draft.lanes[0].capacityMm).toBe(100000);
        expect(result.current.lanes[0]).toMatchObject({
            laneStatus: "MISSING_FROM_BC",
            capacityMm: null,
        });
        expect(result.validation.requiresReset).toBe(true);
    });
    it("requires update permission and rejects Processed edit without changing data", async () => {
        await expect(
            edit.execute({ id: graph.header.id }, {}, reader),
        ).rejects.toMatchObject({ num: 403 });
        await graph.header.update({
            status: "PROCESSED",
            version: 2,
            processedAt: new Date(),
            ProcessedByAccountId: actor.id,
            processIdempotencyKey: uuidv7(),
            processRequestHash: "a".repeat(64),
        });
        await expect(
            edit.execute({ id: graph.header.id }, {}, actor),
        ).rejects.toMatchObject({
            num: 409,
            code: "PRODUCTION_PLANNING_NOT_DRAFT",
        });
    });
    it("paginates bundles, preserves null Draft codes, and filters before count", async () => {
        const page = await bundles.execute(
            { id: graph.header.id },
            { version: 1, pageSize: 1 },
            reader,
        );
        expect(page.count).toBe(2);
        expect(page.records).toHaveLength(1);
        expect(page.records[0].bundleCode).toBeNull();
        expect(
            await bundles.execute(
                { id: graph.header.id },
                { version: 1, sourceType: "SO" },
                reader,
            ),
        ).toMatchObject({ count: 0, records: [], pageNum: 0 });
        expect(
            await bundles.execute(
                { id: graph.header.id },
                { version: 1, page: 3, pageSize: 1 },
                reader,
            ),
        ).toMatchObject({ count: 2, records: [], page: 3, pageNum: 2 });
    });
    it("reads Processed fixture bundles with initialized status without requiring artifacts", async () => {
        const processed = await createPlanningReadGraph(
            yardId,
            actor.id,
            productId,
            fixture.resources[0].id,
            "PROCESSED",
        );
        planningIds.push(processed.header.id);
        const page = await bundles.execute(
            { id: processed.header.id },
            { version: 1 },
            reader,
        );
        expect(page.count).toBe(2);
        expect(page.records).toHaveLength(2);
        for (const bundle of page.records) {
            expect(bundle).toMatchObject({
                status: "QR_GENERATED",
                stockInGapAt: null,
                piecesCount: 4,
            });
            expect(bundle.bundleCode).toBeTruthy();
        }
        const saved = await detail.execute(
            { id: processed.header.id },
            {},
            reader,
        );
        expect(saved).toMatchObject({
            stockInBundles: 0,
            stockInPcs: 0,
            stockOutBundles: 0,
            totalBundles: 2,
            version: 1,
        });
        expect(saved.poLines[0].bundleCount).toBe(2);
    });
    it("fails closed for inconsistent saved allocations after a stable version guard", async () => {
        await graph.line.update({ allocatedQty: 7 });
        await expect(
            detail.execute({ id: graph.header.id }, {}, actor),
        ).rejects.toMatchObject({ num: 500 });
        await graph.bundles[0].update({ piecesCount: 3 });
        await expect(
            edit.execute({ id: graph.header.id }, {}, actor),
        ).rejects.toMatchObject({ num: 500 });
    });
});
