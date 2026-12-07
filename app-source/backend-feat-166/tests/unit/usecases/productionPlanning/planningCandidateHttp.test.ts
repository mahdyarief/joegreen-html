import { describe, expect, it, vi } from "vitest";
vi.mock("../../../../src/middlewares/AuthMiddleware", () => ({
    default: vi.fn(),
}));
vi.mock(
    "../../../../src/usecases/productionPlanning/ListPlanningSalesOrderCandidatesUseCase",
    () => ({
        listPlanningSalesOrderCandidatesUseCase: { execute: vi.fn() },
    }),
);
import router from "../../../../src/routes/v1/ProductionPlanningRouter";
import auth from "../../../../src/middlewares/AuthMiddleware";
import { requirePlanningInternal } from "../../../../src/middlewares/RequirePlanningInternalMiddleware";
import { productionPlanningController } from "../../../../src/controllers/api/ProductionPlanningController";
import { listPlanningSalesOrderCandidatesUseCase as read } from "../../../../src/usecases/productionPlanning/ListPlanningSalesOrderCandidatesUseCase";

describe("candidate HTTP wiring", () => {
    it("registers the static GET before :id with auth/internal guard and no module permission gate", () => {
        type RegisteredRoute = {
            path: string;
            methods: { get?: boolean };
            stack: Array<{ handle: unknown }>;
        };
        const layers = router.stack as Array<{ route?: RegisteredRoute }>;
        const routes = layers.flatMap((layer) =>
            layer.route ? [layer.route] : [],
        );
        const index = routes.findIndex(
            (route) =>
                route.path === "/production-plannings/sales-order-candidates",
        );
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(
            routes.findIndex(
                (route) => route.path === "/production-plannings/:id",
            ),
        );
        expect(routes[index].methods.get).toBe(true);
        const handlers = routes[index].stack.map(
            (layer: { handle: unknown }) => layer.handle,
        );
        expect(handlers).toHaveLength(3);
        expect(handlers.slice(0, 2)).toEqual([auth, requirePlanningInternal]);
    });
    it("passes trusted actor/query to the usecase and uses the standard response envelope", async () => {
        const actor = { id: "internal", RoleId: "role" };
        const query = {
            productionDueDate: "2026-11-24",
            selectionMode: "NORMAL",
        };
        const data = {
            count: 0,
            records: [],
            page: 1,
            pageSize: 10,
            pageNum: 0,
        };
        vi.mocked(read.execute).mockResolvedValueOnce(data);
        const res = {
            locals: { userActive: actor },
            status: vi.fn().mockReturnThis(),
            json: vi.fn(),
        };
        await productionPlanningController.handleSalesOrderCandidates(
            { query } as never,
            res as never,
        );
        expect(read.execute).toHaveBeenCalledWith(query, actor);
        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            message: expect.any(String),
            data,
        });
    });
});
