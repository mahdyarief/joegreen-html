import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response, RequestHandler } from "express";

const state = vi.hoisted(() => ({
    env: { RBAC_ENFORCEMENT: true, LANG_ACTIVE: "en" },
    codes: [] as string[],
    reached: vi.fn(),
    lookup: vi.fn(),
}));
vi.mock("../../../src/config/AllConfig", () => ({
    default: { env: state.env },
}));
vi.mock("../../../src/helpers/cache", () => ({
    cacheFn: vi.fn(),
    CACHE_TAG: { rbac: { allRbac: "rbac" } },
    CACHE_KEYS: { rbac: { rolePermissions: () => "role" } },
    CACHE_TTL: { MEDIUM: 1 },
}));
vi.mock("../../../src/helpers/PermissionCheckHelper", async (original) => {
    // Keep the real hasAll/hasAny behavior; replace only the cached role lookup.
    const actual =
        await original<
            typeof import("../../../src/helpers/PermissionCheckHelper")
        >();
    actual.permissionCheckHelper.getRolePermissionCodes = state.lookup;
    return actual;
});
vi.mock("../../../src/middlewares/AuthMiddleware", () => ({
    default: (_req: Request, _res: Response, next: () => void) => next(),
}));
vi.mock("../../../src/controllers/api/ProductionPlanningController", () => ({
    productionPlanningController: new Proxy({}, { get: () => state.reached }),
}));
vi.mock("../../../src/controllers/api/PlanningInventoryController", () => ({
    planningInventoryController: new Proxy({}, { get: () => state.reached }),
}));
vi.mock(
    "../../../src/controllers/api/SalesOrderPlanningMonitorController",
    () => ({
        salesOrderPlanningMonitorController: new Proxy(
            {},
            { get: () => state.reached },
        ),
    }),
);

import planningRouter from "../../../src/routes/v1/ProductionPlanningRouter";
import monitorRouter from "../../../src/routes/v1/SalesOrderPlanningMonitorRouter";
import inventoryRouter from "../../../src/routes/v1/PlanningInventoryRouter";
import { planningActionPermissions } from "../../../src/usecases/productionPlanning/PlanningReadAccess";

const prefix = "inventory.production_planning.";
const routes = [
    ["get", "/production-plannings/sales-order-candidates", null],
    ["get", "/dropdown/yards", null],
    ["get", "/dropdown/yards/:id/lanes", null],
    ["get", "/dropdown/production-planning-yards", null],
    ["get", "/production-plannings", prefix + "read"],
    ["post", "/production-plannings", prefix + "create"],
    ["get", "/production-plannings/:id", prefix + "read"],
    ["put", "/production-plannings/:id", prefix + "update"],
    ["delete", "/production-plannings/:id", prefix + "delete"],
    ["get", "/production-plannings/:id/bundles", prefix + "read"],
    ["get", "/production-plannings/:id/edit-data", prefix + "update"],
    [
        "get",
        "/sales-order-planning-monitors",
        "inventory.sales_order_planning_monitor.read",
    ],
    [
        "get",
        "/sales-order-planning-monitors/:id",
        "inventory.sales_order_planning_monitor.read",
    ],
    [
        "get",
        "/sales-order-planning-monitors/:id/lines",
        "inventory.sales_order_planning_monitor.read",
    ],
] as const;
const actor = { id: "account", RoleId: "role" };
const inventoryRoutes = [
    ["get", "/inventory-bundles/lookup", null],
    ["get", "/inventory-movements", "inventory.stock_movement.read"],
    [
        "post",
        "/inventory-movements/stock-in",
        "inventory.stock_movement.stock_in",
    ],
    [
        "post",
        "/inventory-movements/stock-out",
        "inventory.stock_movement.stock_out",
    ],
    [
        "get",
        "/production-plan-reports/summary",
        "inventory.production_plan_report.read",
    ],
    [
        "get",
        "/production-plan-reports",
        "inventory.production_plan_report.read",
    ],
    [
        "get",
        "/production-plan-reports/:id",
        "inventory.production_plan_report.read",
    ],
    [
        "post",
        "/production-plan-reports/:id/lanes/:laneId/validate",
        "inventory.production_plan_report.validate",
    ],
] as const;
type RouteLayer = {
    route?: {
        path: string;
        methods: Record<string, boolean>;
        stack: Array<{ handle: RequestHandler }>;
    };
};

async function dispatch(
    method: string,
    path: string,
    user: object | null = actor,
) {
    const router =
        path.startsWith("/inventory-") ||
        path.startsWith("/production-plan-reports")
            ? inventoryRouter
            : path.includes("sales-order-planning-monitors")
              ? monitorRouter
              : planningRouter;
    const layers = (router as unknown as { stack: RouteLayer[] }).stack;
    const route = layers.find(
        (layer) => layer.route?.path === path && layer.route.methods[method],
    )?.route;
    if (!route) throw new Error("Missing route: " + method + " " + path);
    for (const layer of route.stack) {
        await new Promise<void>((resolve, reject) => {
            Promise.resolve(
                layer.handle(
                    {} as Request,
                    { locals: { userActive: user } } as Response,
                    (error?: unknown) => (error ? reject(error) : resolve()),
                ),
            ).catch(reject);
        });
    }
}

beforeEach(() => {
    vi.clearAllMocks();
    state.env.RBAC_ENFORCEMENT = true;
    state.codes = [];
    state.lookup.mockImplementation(async () => state.codes);
    state.reached.mockImplementation(
        (_req: Request, _res: Response, next: () => void) => next(),
    );
});

describe("Planning router authorization through existing middleware", () => {
    it.each(inventoryRoutes)(
        "enforces the new reader/writer permission for %s %s",
        async (method, path, code) => {
            if (code) {
                state.codes = ["unrelated.permission"];
                await expect(dispatch(method, path)).rejects.toMatchObject({
                    num: 403,
                });
                expect(state.reached).not.toHaveBeenCalled();
                state.codes = [code];
            }
            await dispatch(method, path);
            expect(state.reached).toHaveBeenCalledTimes(1);
            if (!code) expect(state.lookup).not.toHaveBeenCalled();
        },
    );
    it.each(inventoryRoutes)(
        "retains existing RBAC-disabled behavior for %s %s",
        async (method, path) => {
            state.env.RBAC_ENFORCEMENT = false;
            await dispatch(method, path);
            expect(state.reached).toHaveBeenCalledTimes(1);
            expect(state.lookup).not.toHaveBeenCalled();
            // Auth is mocked in this boundary suite; actual authentication remains a runtime gate.
            // Only Reports add the unconditional internal-audience middleware.
            if (path.startsWith("/production-plan-reports")) {
                await expect(
                    dispatch(method, path, {
                        ...actor,
                        CustomerId: "customer",
                    }),
                ).rejects.toMatchObject({ num: 403 });
                await expect(
                    dispatch(method, path, null),
                ).rejects.toMatchObject({ num: 401 });
                expect(state.reached).toHaveBeenCalledTimes(1);
            }
        },
    );
    it.each(routes)(
        "enforces the registered permission for %s %s",
        async (method, path, code) => {
            if (code) {
                state.codes = ["unrelated.permission"];
                await expect(dispatch(method, path)).rejects.toMatchObject({
                    num: 403,
                });
                expect(state.reached).not.toHaveBeenCalled();
                state.codes = [code];
            }
            await dispatch(method, path);
            expect(state.reached).toHaveBeenCalledTimes(1);
            if (!code) expect(state.lookup).not.toHaveBeenCalled();
        },
    );
    it.each(routes)(
        "honors RBAC bypass while retaining audience protection for %s %s",
        async (method, path) => {
            state.env.RBAC_ENFORCEMENT = false;
            await dispatch(method, path);
            expect(state.reached).toHaveBeenCalledTimes(1);
            expect(state.lookup).not.toHaveBeenCalled();
            await expect(
                dispatch(method, path, { ...actor, CustomerId: "customer" }),
            ).rejects.toMatchObject({ num: 403 });
            await expect(dispatch(method, path, null)).rejects.toMatchObject({
                num: 401,
            });
            expect(state.reached).toHaveBeenCalledTimes(1);
        },
    );
    it("projects assigned action flags without requiring Read permission or authorizing the endpoint", async () => {
        state.codes = [prefix + "update"];
        expect(await planningActionPermissions(actor)).toEqual({
            canUpdate: true,
            canDelete: false,
        });
        state.codes = [];
        expect(await planningActionPermissions(actor)).toEqual({
            canUpdate: false,
            canDelete: false,
        });
    });
});
