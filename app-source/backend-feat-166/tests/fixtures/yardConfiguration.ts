import { v7 as uuidv7 } from "uuid";

/** Minimal local test data; no BC fetch, queue operation or production fixture. */
export async function createYardFixture(code: string, laneCount = 2) {
    const db = (global as any).DB_PRIMARY;
    const candidate = await db.YardCandidate.create({
        id: uuidv7(),
        code,
        suggestedName: `${code} Yard`,
        availableLaneCount: laneCount,
        membershipVersion: 1,
        lastSyncedAt: new Date(),
    });
    const resources = await db.BcResource.bulkCreate(
        Array.from({ length: laneCount }, (_, i) => ({
            id: uuidv7(),
            no: `${code}-${i + 1}`,
            name: `${code} Lane ${i + 1}`,
            name2: null,
            rawPayload: {},
            lastSyncedAt: new Date(),
            YardCandidateId: candidate.id,
            isActiveFromBc: true,
            availabilityVersion: 1,
        })),
    );
    return { candidate, resources };
}

export function yardCreateBody(
    fixture: Awaited<ReturnType<typeof createYardFixture>>,
) {
    return {
        YardCandidateId: fixture.candidate.id,
        membershipVersion: 1,
        name: `${fixture.candidate.code} Config`,
        status: "ACTIVE" as const,
        lanes: fixture.resources.map((r: { id: string }) => ({
            BcResourceId: r.id,
            capacityMeters: 10.125,
        })),
    };
}

/** Delete only this suite's rows, in FK order; never truncate shared masters/RBAC. */
export async function removeYardFixtures(candidateIds: string[]) {
    if (!candidateIds.length) return;
    const db = (global as any).DB_PRIMARY;
    const configs = await db.YardConfiguration.findAll({
        where: { YardCandidateId: candidateIds },
        attributes: ["id"],
        raw: true,
    });
    if (configs.length)
        await db.YardLaneConfiguration.destroy({
            where: {
                YardConfigurationId: configs.map((c: { id: string }) => c.id),
            },
        });
    await db.YardConfiguration.destroy({
        where: { YardCandidateId: candidateIds },
    });
    await db.BcResource.destroy({ where: { YardCandidateId: candidateIds } });
    await db.YardCandidate.destroy({ where: { id: candidateIds } });
}
