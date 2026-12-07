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
    createTestRole,
    assignPermissionsToRoleBulk,
    ROLE_ID,
} from "../../../fixtures";
import {
    createYardFixture,
    removeYardFixtures,
    yardCreateBody,
} from "../../../fixtures/yardConfiguration";
import { createPlanningReadHeader } from "../../../fixtures/productionPlanning";
import { PERMISSION_CODE } from "../../../../src/constants/permissions";
import { createYardConfigurationUseCase } from "../../../../src/usecases/yardConfiguration/CreateYardConfigurationUseCase";
import {
    listPlanningYardsUseCase as yards,
    listPlanningHistoricalYardsUseCase as historical,
    getPlanningYardLanesUseCase as lanes,
} from "../../../../src/usecases/productionPlanning/PlanningYardReads";
import { listProductionPlanningsUseCase as listUseCase } from "../../../../src/usecases/productionPlanning/ListProductionPlanningsUseCase";

const list = {
    execute: (query: unknown, actor?: PlanningReadActor) =>
        withPlanningPermission(
            PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING.READ,
            actor,
            () => listUseCase.execute(query, actor),
        ),
};
describe("planning A2 read integration", () => {
    let previousRbac: boolean;
    let actor: { id: string; RoleId: string };
    let reader: { id: string; RoleId: string };
    let denied: { id: string; RoleId: string };
    let fixture: Awaited<ReturnType<typeof createYardFixture>>;
    let yardId: string;
    const accountIds: string[] = [],
        roleIds: string[] = [];
    beforeAll(async () => {
        previousRbac = config.env.RBAC_ENFORCEMENT;
        config.env.RBAC_ENFORCEMENT = true;
        const admin = await createTestInternalAccount();
        accountIds.push(admin.id);
        actor = { id: admin.id, RoleId: ROLE_ID.ADMIN };
        const permission = PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING;
        const rows = await DB_PRIMARY.Permission.findAll({
            where: { code: [permission.READ] },
        });
        if (rows.length !== 1)
            throw new Error("Missing seeded planning read permission");
        const readRole = await createTestRole(),
            noRole = await createTestRole();
        roleIds.push(readRole.id, noRole.id);
        await assignPermissionsToRoleBulk([
            { RoleId: readRole.id, PermissionId: rows[0].id },
        ]);
        const readAccount = await createTestInternalAccount({
            RoleId: readRole.id,
        });
        const noAccount = await createTestInternalAccount({
            RoleId: noRole.id,
        });
        accountIds.push(readAccount.id, noAccount.id);
        reader = { id: readAccount.id, RoleId: readRole.id };
        denied = { id: noAccount.id, RoleId: noRole.id };
    });
    beforeEach(async () => {
        fixture = await createYardFixture(
            "M" + uuidv7().replace(/-/g, "").slice(-12),
        );
        const created = await createYardConfigurationUseCase.execute({
            data: yardCreateBody(fixture),
            accountId: actor.id,
        });
        yardId = created.id;
    });
    afterEach(async () => {
        vi.restoreAllMocks();
        if (yardId)
            await DB_PRIMARY.ProductionPlanning.destroy({
                where: { YardConfigurationId: yardId },
            });
        if (fixture) await removeYardFixtures([fixture.candidate.id]);
    });
    afterAll(async () => {
        config.env.RBAC_ENFORCEMENT = previousRbac;
        await DB_PRIMARY.Account.destroy({
            where: { id: accountIds },
            force: true,
        });
        await DB_PRIMARY.RolePermission.destroy({ where: { RoleId: roleIds } });
        await DB_PRIMARY.Role.destroy({ where: { id: roleIds }, force: true });
    });
    it("keeps form and historical eligibility separate and makes each selector one SELECT", async () => {
        const query = vi.spyOn(DB_PRIMARY.sequelize, "query");
        expect(
            (
                await yards.execute({ search: fixture.candidate.code }, denied)
            ).map((y) => y.id),
        ).toEqual([yardId]);
        expect(query).toHaveBeenCalledTimes(1);
        query.mockClear();
        expect(
            await historical.execute(
                { search: fixture.candidate.code },
                denied,
            ),
        ).toEqual([]);
        expect(query).toHaveBeenCalledTimes(1);
        await createPlanningReadHeader(yardId, actor.id);
        await DB_PRIMARY.YardConfiguration.update(
            { status: "INACTIVE" },
            { where: { id: yardId } },
        );
        await fixture.candidate.update({ availableLaneCount: 0 });
        expect(
            await yards.execute({ search: fixture.candidate.code }, reader),
        ).toEqual([]);
        expect(
            await historical.execute(
                { search: fixture.candidate.code },
                reader,
            ),
        ).toEqual([{ id: yardId, code: fixture.candidate.code }]);
    });
    it("returns configured/new/returning lanes, omits Missing and preserves name fallback", async () => {
        await fixture.resources[0].update({
            name: " ",
            name2: " Secondary ",
            availabilityVersion: 2,
        });
        await DB_PRIMARY.YardLaneConfiguration.destroy({
            where: { BcResourceId: fixture.resources[1].id },
        });
        const query = vi.spyOn(DB_PRIMARY.sequelize, "query");
        const result = await lanes.execute({ id: yardId }, {}, denied);
        expect(query).toHaveBeenCalledTimes(2);
        expect(result.lanes[0]).toMatchObject({
            name: "Secondary",
            laneStatus: "NEEDS_CONFIGURATION",
            capacityMm: null,
        });
        expect(result.lanes[1]).toMatchObject({
            laneStatus: "NEW",
            capacityMm: null,
        });
        expect(result.lanes.every((l) => !!l.disabledReason)).toBe(true);
        await fixture.resources[0].update({ isActiveFromBc: false });
        expect(
            (await lanes.execute({ id: yardId }, {}, reader)).lanes,
        ).toHaveLength(1);
    });
    it("converts configured capacities exactly and handles empty, inactive and missing yards", async () => {
        expect(
            (await lanes.execute({ id: yardId }, {}, reader)).lanes[0],
        ).toMatchObject({
            laneStatus: "CONFIGURED",
            capacityMm: 10125,
            disabledReason: null,
        });
        await DB_PRIMARY.BcResource.update(
            { isActiveFromBc: false },
            { where: { YardCandidateId: fixture.candidate.id } },
        );
        expect((await lanes.execute({ id: yardId }, {}, reader)).lanes).toEqual(
            [],
        );
        await DB_PRIMARY.YardConfiguration.update(
            { status: "INACTIVE" },
            { where: { id: yardId } },
        );
        await expect(
            lanes.execute({ id: yardId }, {}, reader),
        ).rejects.toMatchObject({ num: 400 });
        await expect(
            lanes.execute({ id: uuidv7() }, {}, reader),
        ).rejects.toMatchObject({ num: 404 });
    });
    it("enforces real read permission and internal audience without reseeding RBAC", async () => {
        await expect(list.execute({}, denied)).rejects.toMatchObject({
            num: 403,
        });
        await expect(
            list.execute({}, { ...actor, CustomerId: uuidv7() }),
        ).rejects.toMatchObject({ num: 403 });
        await expect(
            yards.execute({}, { ...actor, CustomerId: uuidv7() }),
        ).rejects.toMatchObject({ num: 403 });
    });
    it("returns saved summaries with status-aware action flags and two data SELECTs", async () => {
        const draft = await createPlanningReadHeader(yardId, actor.id, {
            yardCodeSnapshot: "SAVED",
        });
        await createPlanningReadHeader(yardId, actor.id, {
            status: "PROCESSED",
        });
        const rows = await list.execute(
            { YardConfigurationId: yardId },
            reader,
        );
        expect(rows.count).toBe(2);
        expect(
            rows.records.every(
                (r) => !r.permissions.canEdit && !r.permissions.canDelete,
            ),
        ).toBe(true);
        // Warm the shared permission cache before measuring only the two data reads.
        await list.execute({ YardConfigurationId: yardId }, actor);
        const query = vi.spyOn(DB_PRIMARY.sequelize, "query");
        const result = await list.execute(
            { YardConfigurationId: yardId },
            actor,
        );
        expect(query).toHaveBeenCalledTimes(2);
        expect(result.records.find((r) => r.id === draft.id)).toMatchObject({
            yardCode: "SAVED",
            totalPcs: 8,
            concreteVolumeM3: "0.456000",
            productionDueDate: "2026-11-25",
            permissions: { canEdit: true, canDelete: true },
        });
        expect(
            result.records.find((r) => r.status === "PROCESSED")?.permissions,
        ).toEqual({ canEdit: false, canDelete: false });
    });
    it("filters before pagination and keeps requested out-of-range pages", async () => {
        const header = await createPlanningReadHeader(yardId, actor.id);
        expect(
            await list.execute(
                { search: header.code, status: "DRAFT", page: 2, pageSize: 1 },
                reader,
            ),
        ).toMatchObject({
            count: 1,
            records: [],
            page: 2,
            pageSize: 1,
            pageNum: 1,
        });
        expect(
            await list.execute(
                { YardConfigurationId: yardId, status: "PROCESSED" },
                reader,
            ),
        ).toMatchObject({ count: 0, records: [], pageNum: 0 });
    });
});
