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
import config from "../../../../src/config/AllConfig";
import { PERMISSION_CODE } from "../../../../src/constants/permissions";
import requirePermission from "../../../../src/middlewares/RequirePermissionMiddleware";
import { createRoleUseCase } from "../../../../src/usecases/role";
import { createYardConfigurationUseCase as create } from "../../../../src/usecases/yardConfiguration/CreateYardConfigurationUseCase";
import { updateYardConfigurationUseCase as update } from "../../../../src/usecases/yardConfiguration/UpdateYardConfigurationUseCase";
import { getYardConfigurationUseCase as get } from "../../../../src/usecases/yardConfiguration/GetYardConfigurationUseCase";
import { listYardConfigurationsUseCase as list } from "../../../../src/usecases/yardConfiguration/ListYardConfigurationsUseCase";
import { listYardCandidatesDropdownUseCase as candidates } from "../../../../src/usecases/dropdown/ListYardCandidatesDropdownUseCase";
import { listYardCandidateLanesDropdownUseCase as lanes } from "../../../../src/usecases/dropdown/ListYardCandidateLanesDropdownUseCase";
import { createTestInternalAccount, createTestRole } from "../../../fixtures";
import {
    createYardFixture,
    removeYardFixtures,
    yardCreateBody,
} from "../../../fixtures/yardConfiguration";

const db = () => (global as any).DB_PRIMARY;
const permissions = PERMISSION_CODE.MASTER_DATA.YARD_CONFIGURATION;
type Fixture = Awaited<ReturnType<typeof createYardFixture>>;

describe("Yard Configuration", () => {
    let accountId: string;
    let fixture: Fixture;
    let serial = 91000;
    const candidateIds: string[] = [];
    const roleIds: string[] = [];
    const roles: Record<string, string> = {};
    const priorRbac = config.env.RBAC_ENFORCEMENT;

    async function seed(laneCount = 2) {
        const result = await createYardFixture(`M${++serial}`, laneCount);
        candidateIds.push(result.candidate.id);
        return result;
    }
    const createCurrent = () =>
        create.execute({ data: yardCreateBody(fixture), accountId });
    async function editBody(id: string) {
        const detail = await get.execute({ id });
        return {
            version: detail.version,
            membershipVersion: detail.membershipVersion,
            name: detail.name,
            status: detail.status,
            lanes: detail.lanes
                .filter((l) => l.laneStatus !== "MISSING_FROM_BC")
                .map((l) => ({
                    BcResourceId: l.BcResourceId,
                    capacityMeters: l.capacityMeters ?? 20,
                })),
        };
    }
    function authorize(roleId: string, code: string) {
        return new Promise<void>((resolve, reject) => {
            requirePermission(code)(
                {} as any,
                { locals: { userActive: { RoleId: roleId } } } as any,
                (error?: unknown) => (error ? reject(error) : resolve()),
            );
        });
    }

    beforeAll(async () => {
        config.env.RBAC_ENFORCEMENT = true;
        accountId = (await createTestInternalAccount()).id;
        // Share expensive RBAC/account setup; use the existing implied-permission writer.
        for (const [key, code] of Object.entries({
            create: permissions.CREATE,
            update: permissions.UPDATE,
        })) {
            const permission = await db().Permission.findOne({
                where: { code },
            });
            if (!permission)
                throw new Error(`Missing seeded permission: ${code}`);
            const role = await createRoleUseCase.execute({
                name: `Yard ${key} ${uuidv7()}`,
                roleType: "INTERNAL",
                PermissionIds: [permission.id],
            });
            roles[key] = role.id;
            roleIds.push(role.id);
        }
        roles.none = (await createTestRole()).id;
        roleIds.push(roles.none);
    });
    beforeEach(async () => {
        fixture = await seed();
    });
    afterEach(async () => {
        vi.restoreAllMocks();
        await removeYardFixtures(candidateIds);
        candidateIds.length = 0;
    });
    afterAll(async () => {
        config.env.RBAC_ENFORCEMENT = priorRbac;
        await db().RolePermission.destroy({ where: { RoleId: roleIds } });
        await db().Role.destroy({ where: { id: roleIds }, force: true });
        if (accountId)
            await db().Account.destroy({
                where: { id: accountId },
                force: true,
            });
    });

    it("enforces assigned permissions and implied read without bypassing RBAC", async () => {
        await expect(
            authorize(roles.create, permissions.CREATE),
        ).resolves.toBeUndefined();
        await expect(
            authorize(roles.create, permissions.READ),
        ).resolves.toBeUndefined();
        await expect(
            authorize(roles.update, permissions.UPDATE),
        ).resolves.toBeUndefined();
        await expect(
            authorize(roles.update, permissions.READ),
        ).resolves.toBeUndefined();
        await expect(
            authorize(roles.create, permissions.UPDATE),
        ).rejects.toMatchObject({ num: 403 });
        await expect(
            authorize(roles.none, permissions.READ),
        ).rejects.toMatchObject({ num: 403 });
    });

    it("serves candidate membership/fallbacks and excludes even Inactive saved configurations", async () => {
        await fixture.resources[0].update({ name: " ", name2: " Secondary " });
        const available = await candidates.execute({
            search: fixture.candidate.code,
        });
        expect(available.some((c) => c.id === fixture.candidate.id)).toBe(true);
        const group = await lanes.execute({
            routeParams: { id: fixture.candidate.id },
        });
        expect(group.lanes).toHaveLength(2);
        expect(group.lanes[0].name).toBe("Secondary");
        await create.execute({
            data: { ...yardCreateBody(fixture), status: "INACTIVE" },
            accountId,
        });
        expect(
            await candidates.execute({ search: fixture.candidate.code }),
        ).toEqual([]);
        await expect(
            lanes.execute({ routeParams: { id: fixture.candidate.id } }),
        ).rejects.toMatchObject({ num: 409 });
    });

    it("creates numeric Detail/List summaries and supports search/status/beyond-last pagination", async () => {
        const { id } = await createCurrent();
        expect(await get.execute({ id })).toMatchObject({
            id,
            version: 1,
            yardCapacityMeters: 20.25,
            availableLaneCount: 2,
        });
        const result = await list.execute({
            search: fixture.candidate.code,
            status: "ACTIVE",
        });
        expect(result.count).toBe(1);
        expect(result.records[0]).toMatchObject({
            id,
            yardCapacityMeters: 20.25,
        });
        expect(
            (
                await list.execute({
                    search: fixture.candidate.code,
                    status: "INACTIVE",
                })
            ).records,
        ).toEqual([]);
        expect(
            await list.execute({
                search: fixture.candidate.code,
                page: 2,
                pageSize: 1,
            }),
        ).toMatchObject({ count: 1, records: [], pageNum: 1 });
    });

    it("rejects invalid input before a transaction and missing identities with 404", async () => {
        const transaction = vi.spyOn(db().sequelize, "transaction");
        await expect(
            create.execute({
                data: { ...yardCreateBody(fixture), lanes: [] },
                accountId,
            }),
        ).rejects.toMatchObject({ num: 422 });
        await expect(
            update.execute({
                routeParams: { id: "invalid" },
                data: {},
                accountId,
            }),
        ).rejects.toMatchObject({ num: 422 });
        expect(transaction).not.toHaveBeenCalled();
        await expect(get.execute({ id: uuidv7() })).rejects.toMatchObject({
            num: 404,
        });
        await expect(
            lanes.execute({ routeParams: { id: uuidv7() } }),
        ).rejects.toMatchObject({ num: 404 });
    });

    it("rejects stale or partial Create without persisting a header", async () => {
        const body = yardCreateBody(fixture);
        await expect(
            create.execute({
                data: { ...body, membershipVersion: 2 },
                accountId,
            }),
        ).rejects.toMatchObject({ num: 409 });
        await expect(
            create.execute({
                data: { ...body, lanes: body.lanes.slice(0, 1) },
                accountId,
            }),
        ).rejects.toMatchObject({ num: 400 });
        expect(
            await db().YardConfiguration.count({
                where: { YardCandidateId: fixture.candidate.id },
            }),
        ).toBe(0);
    });

    it("serializes two Creates for one candidate without duplicate configuration", async () => {
        const results = await Promise.allSettled([
            createCurrent(),
            createCurrent(),
        ]);
        expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
        expect(results.find((r) => r.status === "rejected")).toMatchObject({
            reason: { num: 409 },
        });
        expect(
            await db().YardConfiguration.count({
                where: { YardCandidateId: fixture.candidate.id },
            }),
        ).toBe(1);
    });

    it("rolls back the header when child insertion fails", async () => {
        vi.spyOn(
            db().YardLaneConfiguration,
            "bulkCreate",
        ).mockRejectedValueOnce(new Error("Injected child failure"));
        await expect(createCurrent()).rejects.toThrow("Injected child failure");
        expect(
            await db().YardConfiguration.count({
                where: { YardCandidateId: fixture.candidate.id },
            }),
        ).toBe(0);
    });

    it("updates atomically, preserves child IDs and rejects a stale resubmission", async () => {
        const { id } = await createCurrent();
        const before = await db().YardLaneConfiguration.findAll({
            where: { YardConfigurationId: id },
            attributes: ["id"],
            raw: true,
        });
        const body = await editBody(id);
        body.lanes[0].capacityMeters = 30;
        await update.execute({ routeParams: { id }, data: body, accountId });
        expect(await get.execute({ id })).toMatchObject({
            version: 2,
            yardCapacityMeters: 40.125,
        });
        const after = await db().YardLaneConfiguration.findAll({
            where: { YardConfigurationId: id },
            attributes: ["id"],
            raw: true,
        });
        expect(after.map((r: { id: string }) => r.id).sort()).toEqual(
            before.map((r: { id: string }) => r.id).sort(),
        );
        await expect(
            update.execute({ routeParams: { id }, data: body, accountId }),
        ).rejects.toMatchObject({ num: 409 });
    });

    it("rejects changed membership and substituted Lane identities without updating the header", async () => {
        const { id } = await createCurrent();
        const body = await editBody(id);
        await fixture.candidate.update({ membershipVersion: 2 });
        await expect(
            update.execute({ routeParams: { id }, data: body, accountId }),
        ).rejects.toMatchObject({ num: 409 });
        const invalid = {
            ...body,
            membershipVersion: 2,
            lanes: body.lanes.map((l) => ({ ...l })),
        };
        invalid.lanes[0].BcResourceId = uuidv7();
        await expect(
            update.execute({ routeParams: { id }, data: invalid, accountId }),
        ).rejects.toMatchObject({ num: 400 });
        expect(await get.execute({ id })).toMatchObject({
            version: 1,
            yardCapacityMeters: 20.25,
        });
    });

    it("configures a New Lane without replacing existing children", async () => {
        const { id } = await createCurrent();
        const fresh = await db().BcResource.create({
            id: uuidv7(),
            no: `${fixture.candidate.code}-03`,
            name: "Fresh Lane",
            rawPayload: {},
            lastSyncedAt: new Date(),
            YardCandidateId: fixture.candidate.id,
            isActiveFromBc: true,
            availabilityVersion: 1,
        });
        await fixture.candidate.update({
            availableLaneCount: 3,
            membershipVersion: 2,
        });
        const detail = await get.execute({ id });
        expect(detail.yardCapacityMeters).toBeNull();
        expect(
            detail.lanes.find((l) => l.BcResourceId === fresh.id)?.laneStatus,
        ).toBe("NEW");
        expect((await list.execute({ search: fixture.candidate.code })).records[0]).toMatchObject({ availableLaneCount: 3, yardCapacityMeters: null });
        await update.execute({
            routeParams: { id },
            data: await editBody(id),
            accountId,
        });
        expect(await get.execute({ id })).toMatchObject({
            availableLaneCount: 3,
            yardCapacityMeters: 40.25,
        });
    });

    it("keeps supporting reads page/group scoped without N+1 queries", async () => {
        const query = vi.spyOn(db().sequelize, "query");
        await lanes.execute({ routeParams: { id: fixture.candidate.id } });
        expect(query).toHaveBeenCalledTimes(2);
        const search = `Query scope ${uuidv7()}`;
        const first = await create.execute({
            data: { ...yardCreateBody(fixture), name: search },
            accountId,
        });
        const other = await seed(3);
        const second = await create.execute({
            data: { ...yardCreateBody(other), name: search, status: "INACTIVE" },
            accountId,
        });
        query.mockClear();
        const detail = await get.execute({ id: first.id });
        expect(query).toHaveBeenCalledTimes(3);
        expect(detail).toMatchObject({ availableLaneCount: 2, yardCapacityMeters: 20.25 });
        query.mockClear();
        const result = await list.execute({ search, pageSize: 2 });
        expect(query).toHaveBeenCalledTimes(3);
        expect(result.count).toBe(2);
        expect(result.records).toHaveLength(2);
        expect(result.records.find(r => r.id === first.id)).toMatchObject({
            availableLaneCount: 2, yardCapacityMeters: 20.25,
        });
        expect(result.records.find(r => r.id === second.id)).toMatchObject({
            status: "INACTIVE", availableLaneCount: 3, yardCapacityMeters: 30.375,
        });
        query.mockClear();
        const empty = await list.execute({
            search,
            page: 3,
            pageSize: 1,
        });
        expect(query).toHaveBeenCalledTimes(2);
        expect(empty).toMatchObject({ count: 2, records: [], pageNum: 2 });
    });

    it("rolls back changed children when the header write fails", async () => {
        const { id } = await createCurrent();
        const body = await editBody(id);
        body.lanes[0].capacityMeters = 90;
        vi.spyOn(
            db().YardConfiguration.prototype,
            "update",
        ).mockRejectedValueOnce(new Error("Injected header failure"));
        await expect(
            update.execute({ routeParams: { id }, data: body, accountId }),
        ).rejects.toThrow("Injected header failure");
        expect(await get.execute({ id })).toMatchObject({
            version: 1,
            yardCapacityMeters: 20.25,
        });
    });

    it("retains Missing code/snapshot and invalidates returning capacity even without a Missing Save", async () => {
        const { id } = await createCurrent();
        const r = fixture.resources[0];
        await r.update({ isActiveFromBc: false, availabilityVersion: 2 });
        await fixture.candidate.update({
            availableLaneCount: 1,
            membershipVersion: 2,
        });
        const missing = await get.execute({ id });
        expect(
            missing.lanes.find((l) => l.BcResourceId === r.id),
        ).toMatchObject({
            no: r.no,
            name: r.name,
            laneStatus: "MISSING_FROM_BC",
            capacityMeters: null,
        });
        expect((await list.execute({ search: fixture.candidate.code })).records[0]).toMatchObject({ availableLaneCount: 1, yardCapacityMeters: 10.125 });
        await r.update({ isActiveFromBc: true, availabilityVersion: 3 });
        await fixture.candidate.update({
            availableLaneCount: 2,
            membershipVersion: 3,
        });
        const returned = await get.execute({ id });
        expect((await list.execute({ search: fixture.candidate.code })).records[0]).toMatchObject({ availableLaneCount: 2, yardCapacityMeters: null });
        expect(returned.yardCapacityMeters).toBeNull();
        expect(
            returned.lanes.find((l) => l.BcResourceId === r.id)?.laneStatus,
        ).toBe("NEEDS_CONFIGURATION");
        await update.execute({
            routeParams: { id },
            data: await editBody(id),
            accountId,
        });
        expect(
            (await get.execute({ id })).lanes.every(
                (l) => l.laneStatus === "CONFIGURED",
            ),
        ).toBe(true);
    });

    it("requires Inactive with zero available and retains/reset Missing history on Save", async () => {
        const { id } = await createCurrent();
        await db().BcResource.update(
            { isActiveFromBc: false, availabilityVersion: 2 },
            { where: { YardCandidateId: fixture.candidate.id } },
        );
        await fixture.candidate.update({
            availableLaneCount: 0,
            membershipVersion: 2,
        });
        const body = await editBody(id);
        await expect(
            update.execute({ routeParams: { id }, data: body, accountId }),
        ).rejects.toMatchObject({ num: 400 });
        await update.execute({
            routeParams: { id },
            data: { ...body, status: "INACTIVE" },
            accountId,
        });
        expect(await get.execute({ id })).toMatchObject({
            status: "INACTIVE",
            yardCapacityMeters: 0,
            availableLaneCount: 0,
        });
        expect((await list.execute({ search: fixture.candidate.code })).records[0]).toMatchObject({ status: "INACTIVE", availableLaneCount: 0, yardCapacityMeters: 0 });
        const history = await db().YardLaneConfiguration.findAll({
            where: { YardConfigurationId: id },
            raw: true,
        });
        expect(history).toHaveLength(2);
        expect(
            history.every(
                (l: { capacityMeters: unknown }) => l.capacityMeters === null,
            ),
        ).toBe(true);
    });

    it("rejects overflow without silently truncating candidate lanes or Detail history", async () => {
        const large = await seed(1001);
        await expect(
            lanes.execute({ routeParams: { id: large.candidate.id } }),
        ).rejects.toMatchObject({ num: 400 });
        const { id } = await createCurrent();
        // Reuse the bulk fixture instead of inserting another thousand rows.
        await db().BcResource.update(
            { YardCandidateId: fixture.candidate.id },
            {
                where: { YardCandidateId: large.candidate.id },
            },
        );
        await expect(get.execute({ id })).rejects.toMatchObject({ num: 400 });
    });

    it("allows only one concurrent Update without mixing submitted values", async () => {
        const { id } = await createCurrent();
        const body = await editBody(id);
        const first = { ...body, name: "First Save", lanes: body.lanes.map(l => ({ ...l, capacityMeters: 30 })) };
        const second = { ...body, name: "Second Save", lanes: body.lanes.map(l => ({ ...l, capacityMeters: 40 })) };
        const results = await Promise.allSettled([
            update.execute({ routeParams: { id }, data: first, accountId }),
            update.execute({ routeParams: { id }, data: second, accountId }),
        ]);
        expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
        expect(results.find(r => r.status === "rejected")).toMatchObject({ reason: { num: 409 } });
        const winner = results[0].status === "fulfilled" ? first : second;
        const detail = await get.execute({ id });
        expect(detail).toMatchObject({ version: 2, name: winner.name, yardCapacityMeters: winner.lanes[0].capacityMeters * 2 });
        expect(detail.lanes.every(l => l.capacityMeters === winner.lanes[0].capacityMeters)).toBe(true);
    });

    it("rejects mixed union overflow in Detail/Update without pruning Missing or writing changes", async () => {
        const { id } = await createCurrent();
        const original = await editBody(id);
        const originalRows = await db().YardLaneConfiguration.findAll({ where: { YardConfigurationId: id }, raw: true });
        const originalIds = originalRows.map((l: { id: string }) => l.id).sort();
        await fixture.resources[0].update({ isActiveFromBc: false, availabilityVersion: 2 });
        const fresh = Array.from({ length: 999 }, (_, i) => ({
            id: uuidv7(), no: `${fixture.candidate.code}-${i + 3}`, name: "New Lane", rawPayload: {},
            lastSyncedAt: new Date(), YardCandidateId: fixture.candidate.id,
            isActiveFromBc: true, availabilityVersion: 1,
        }));
        await db().BcResource.bulkCreate(fresh);
        await fixture.candidate.update({ availableLaneCount: 1000, membershipVersion: 2 });
        // 1,000 available + one Missing: each input is within its own limit.
        const data = { ...original, name: "Must not persist", membershipVersion: 2,
            lanes: [fixture.resources[1], ...fresh].map(r => ({ BcResourceId: r.id, capacityMeters: 20 })),
        };
        await expect(get.execute({ id })).rejects.toMatchObject({ num: 400 });
        await expect(update.execute({ routeParams: { id }, data, accountId })).rejects.toMatchObject({ num: 400 });
        const persisted = await db().YardConfiguration.findByPk(id);
        expect(persisted.version).toBe(1);
        expect(persisted.name).toBe(original.name);
        const history = await db().YardLaneConfiguration.findAll({ where: { YardConfigurationId: id }, raw: true });
        expect(history.map((l: { id: string }) => l.id).sort()).toEqual(originalIds);
        expect(history.every((l: { capacityMeters: string | number }) => Number(l.capacityMeters) === 10.125)).toBe(true);
    });
});
