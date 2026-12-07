import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    planningLaneOption,
    getPlanningYardLanesUseCase,
} from "../../../../src/usecases/productionPlanning/PlanningYardReads";
import { planningListPredicate } from "../../../../src/usecases/productionPlanning/ListProductionPlanningsUseCase";
import { ListProductionPlanningsQuerySchema } from "../../../../src/schemas/ProductionPlanningSchema";

const actor = { id: "actor", RoleId: "role" };
const yardId = "019a3210-0000-7000-8000-000000000002";
const lane = () => ({
    id: "resource",
    no: "M1-01",
    name: " ",
    name2: null,
    availabilityVersion: 2,
    configurationId: "saved",
    capacityMeters: "10.125",
    resourceAvailabilityVersion: 2,
});
describe("A2 bounded read projections", () => {
    const query = vi.fn();
    beforeEach(() => {
        query.mockReset();
        vi.stubGlobal("DB_PRIMARY", { sequelize: { query } });
    });
    afterEach(() => vi.unstubAllGlobals());
    it("omits collection predicates entirely when no search is requested", () => {
        const filter = planningListPredicate(
            ListProductionPlanningsQuerySchema.parse({}),
        );
        expect(filter.sql).toBe("");
        expect(filter.replacements).toEqual({ limit: 10, offset: 0 });
    });
    it("combines filters with bound EXISTS without collection fanout", () => {
        const filter = planningListPredicate(
            ListProductionPlanningsQuerySchema.parse({
                search: " SO' ",
                itemCode: " PC ",
                YardConfigurationId: yardId,
                status: "DRAFT",
                sourceCategory: "SALES_ORDER_ONLY",
                page: 3,
                pageSize: 10,
            }),
        );
        expect(filter.sql.match(/EXISTS/g)).toHaveLength(2);
        expect(filter.sql).toContain("s.sourceType = 'SO'");
        expect(filter.sql).not.toContain("LIKE '%SO");
        expect(filter.replacements).toMatchObject({
            search: "%SO'%",
            itemCode: "%PC%",
            yardId,
            offset: 20,
        });
    });
    it("disables invalid and stale capacity, never publishing it as ready", () => {
        expect(planningLaneOption(lane())).toMatchObject({
            name: "M1-01",
            capacityMm: 10125,
            disabledReason: null,
        });
        for (const capacityMeters of ["0.000", "10000.000", "1.0001", null]) {
            expect(
                planningLaneOption({ ...lane(), capacityMeters }),
            ).toMatchObject({
                laneStatus: "NEEDS_CONFIGURATION",
                capacityMm: null,
            });
        }
        expect(
            planningLaneOption({ ...lane(), resourceAvailabilityVersion: 1 }),
        ).toMatchObject({
            laneStatus: "NEEDS_CONFIGURATION",
            capacityMm: null,
        });
        expect(
            planningLaneOption({ ...lane(), configurationId: null }),
        ).toMatchObject({ laneStatus: "NEW", capacityMm: null });
    });
    it("rejects 1001 available lane options without truncation or a history scan", async () => {
        query
            .mockResolvedValueOnce([
                {
                    id: yardId,
                    code: "M1",
                    name: "Yard",
                    status: "ACTIVE",
                    YardCandidateId: "candidate",
                },
            ])
            .mockResolvedValueOnce(Array.from({ length: 1001 }, lane));
        await expect(
            getPlanningYardLanesUseCase.execute({ id: yardId }, {}, actor),
        ).rejects.toMatchObject({ num: 400 });
        expect(query).toHaveBeenCalledTimes(2);
        expect(query.mock.calls[1][1].replacements.limit).toBe(1001);
        expect(query.mock.calls[1][0]).toContain("r.isActiveFromBc = 1");
    });
    it("validates UUIDs before data reads", async () => {
        await expect(
            getPlanningYardLanesUseCase.execute({ id: "invalid" }, {}, actor),
        ).rejects.toMatchObject({ num: 422 });
        expect(query).not.toHaveBeenCalled();
    });
});
