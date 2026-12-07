import { beforeEach, describe, expect, it, vi } from "vitest";

const queueMock = vi.hoisted(() => ({
    getJobs: vi.fn(),
    getJob: vi.fn(),
}));

const queueManagerMock = vi.hoisted(() => ({
    getQueue: vi.fn(() => queueMock),
    addJobToQueue: vi.fn(),
}));

const runWriterMock = vi.hoisted(() => ({
    findActiveRun: vi.fn(),
    createRun: vi.fn(),
    executeEnqueue: vi.fn(),
    attachQueueJobMetadata: vi.fn(),
    markCancelled: vi.fn(),
}));

const shouldReuseActiveRunMock = vi.hoisted(() => vi.fn());
const getBcIntegrationConfigMock = vi.hoisted(() => vi.fn());

vi.mock("../../../../src/queues/QueueManager", () => ({
    default: queueManagerMock,
}));

vi.mock("../../../../src/usecases/bcIntegration/run", () => ({
    bcIntegrationRunWriterUseCase: runWriterMock,
    shouldReuseActiveRunOrCancelStale: shouldReuseActiveRunMock,
}));

vi.mock("../../../../src/config/BcIntegrationConfig", () => ({
    getBcIntegrationConfig: getBcIntegrationConfigMock,
}));

vi.mock("../../../../src/telemetry/logger", () => ({ logError: vi.fn() }));

import { QUEUE_NAMES } from "../../../../src/config/BullMQConfig";
import { BC_INTEGRATION_RUN } from "../../../../src/constants/AppConstants";
import { enqueueBcResourceSyncUseCase } from "../../../../src/usecases/bcIntegration/resource/EnqueueBcResourceSyncUseCase";
import { getBcResourceSyncStatusUseCase } from "../../../../src/usecases/bcIntegration/resource/GetBcResourceSyncStatusUseCase";

// Mock queue and DB boundaries to verify status reads and canonical run reconciliation.
describe("Resource sync use cases", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getBcIntegrationConfigMock.mockReturnValue({
            tenantId: "tenant-1",
            environment: "test",
            productionCompanyId: "company-1",
        });
        queueManagerMock.getQueue.mockReturnValue(queueMock);
        queueMock.getJobs.mockResolvedValue([]);
        queueMock.getJob.mockResolvedValue(null);
        runWriterMock.findActiveRun.mockResolvedValue(null);
        runWriterMock.createRun.mockResolvedValue({ id: 10 });
        runWriterMock.executeEnqueue.mockImplementation(
            async (_context: unknown, enqueue: () => Promise<unknown>) =>
                enqueue(),
        );
        runWriterMock.attachQueueJobMetadata.mockResolvedValue(undefined);
        runWriterMock.markCancelled.mockResolvedValue(undefined);
        shouldReuseActiveRunMock.mockResolvedValue(false);
        (global as any).DB_PRIMARY = {
            sequelize: { query: vi.fn() },
            BcIntegrationRun: { findByPk: vi.fn() },
        };
    });

    it("reads only the target publication marker with one bounded DB query", async () => {
        const query = (global as any).DB_PRIMARY.sequelize.query as ReturnType<
            typeof vi.fn
        >;
        query.mockResolvedValue([{ LastPublishedRunId: 8 }]);

        const result = await getBcResourceSyncStatusUseCase.execute();

        expect(query).toHaveBeenCalledTimes(1);
        expect(result).toEqual({
            queueName: QUEUE_NAMES.BC_RESOURCE_PULL_SYNC,
            isQueuedOrRunning: false,
            counts: { waiting: 0, active: 0, delayed: 0 },
            lastSuccess: { runId: "8" },
        });
        const [sql, options] = query.mock.calls[0];
        expect(sql).toContain("SELECT LastPublishedRunId");
        expect(sql).toContain("FROM tb_bc_resource_sync_state");
        expect(sql).toContain("tenantId = :tenantId");
        expect(sql).toContain("environment = :environment");
        expect(sql).toContain("companyId = :companyId");
        expect(sql).toContain("LIMIT 1");
        expect(sql).not.toMatch(/JOIN|tb_bc_integration_runs|ORDER BY/i);
        expect(options.replacements).toEqual({
            tenantId: "tenant-1", environment: "test", companyId: "company-1",
        });
    });

    it.each([
        { label: "no control row", rows: [] },
        { label: "no publication marker", rows: [{ LastPublishedRunId: null }] },
    ])(
        "returns null before a successful publication: $label", async ({ rows }) => {
            (global as any).DB_PRIMARY.sequelize.query.mockResolvedValue(rows);
            const result = await getBcResourceSyncStatusUseCase.execute();
            expect(result.lastSuccess).toBeNull();
            expect(result).not.toHaveProperty("lastAttempt");
        },
    );

    it.each(["waiting", "active"] as const)("keeps %s jobs busy and preserves the last publication", async (status) => {
        (global as any).DB_PRIMARY.sequelize.query.mockResolvedValue([{ LastPublishedRunId: "159" }]);
        queueMock.getJobs.mockImplementation(async ([state]: string[]) => state === status ? [{}] : []);
        const result = await getBcResourceSyncStatusUseCase.execute();
        expect(result.isQueuedOrRunning).toBe(true);
        expect(result.counts[status]).toBe(1);
        expect(result.lastSuccess).toEqual({ runId: "159" });
    });

    it.each([
        ["future schedule", { triggerType: "SCHEDULED" }, 0, false],
        ["scheduled retry", { triggerType: "SCHEDULED" }, 1, true],
        ["manual delay", { triggerType: "MANUAL" }, 0, true],
    ])("reports delayed %s activity correctly", async (_label, data, attemptsMade, busy) => {
        (global as any).DB_PRIMARY.sequelize.query.mockResolvedValue([{ LastPublishedRunId: 8 }]);
        queueMock.getJobs.mockImplementation(async ([status]: string[]) =>
            status === "delayed" ? [{ data, attemptsMade }] : [],
        );
        const result = await getBcResourceSyncStatusUseCase.execute();
        expect(result.isQueuedOrRunning).toBe(busy);
        expect(result.counts.delayed).toBe(1);
        expect(result.lastSuccess).toEqual({ runId: "8" });
    });

    it("rejects acceptance while a grace-protected run has no job metadata", async () => {
        runWriterMock.findActiveRun.mockResolvedValue({ id: 9, queueJobId: null });
        shouldReuseActiveRunMock.mockResolvedValue(true);

        await expect(enqueueBcResourceSyncUseCase.execute({ triggeredByAccountId: "account-1" }))
            .rejects.toMatchObject({ num: 503 });

        expect(runWriterMock.markCancelled).not.toHaveBeenCalled();
        expect(runWriterMock.createRun).not.toHaveBeenCalled();
        expect(queueManagerMock.addJobToQueue).not.toHaveBeenCalled();
        expect(runWriterMock.attachQueueJobMetadata).not.toHaveBeenCalled();
    });

    it("reuses an active run once its job metadata is available", async () => {
        runWriterMock.findActiveRun.mockResolvedValue({
            id: 9, queueJobId: "bc-resource-run-9", triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
        });
        shouldReuseActiveRunMock.mockResolvedValue(true);

        await expect(enqueueBcResourceSyncUseCase.execute({ triggeredByAccountId: "account-1" }))
            .resolves.toMatchObject({ runId: "9", jobId: "bc-resource-run-9", reusedActiveRun: true });

        expect(runWriterMock.createRun).not.toHaveBeenCalled();
        expect(queueManagerMock.addJobToQueue).not.toHaveBeenCalled();
    });

    it("continues enqueue after the shared guard releases a stale run without job metadata", async () => {
        runWriterMock.findActiveRun.mockResolvedValue({ id: 9, queueJobId: null });
        shouldReuseActiveRunMock.mockResolvedValue(false);
        queueManagerMock.addJobToQueue.mockResolvedValue({ id: "bc-resource-run-10" });

        await expect(enqueueBcResourceSyncUseCase.execute({ triggeredByAccountId: "account-1" }))
            .resolves.toMatchObject({ runId: "10", jobId: "bc-resource-run-10", reusedActiveRun: false });
        expect(runWriterMock.createRun).toHaveBeenCalledTimes(1);
    });

    it("links a new job by its run-specific ID without a canonical read", async () => {
        queueManagerMock.addJobToQueue.mockResolvedValue({ id: "bc-resource-run-10" });
        const result = await enqueueBcResourceSyncUseCase.execute({ triggeredByAccountId: "account-1" });
        expect(result).toMatchObject({ runId: "10", jobId: "bc-resource-run-10", reusedActiveRun: false });
        expect(queueManagerMock.addJobToQueue).toHaveBeenCalledWith(
            QUEUE_NAMES.BC_RESOURCE_PULL_SYNC,
            expect.objectContaining({ runId: "10" }),
            expect.objectContaining({ jobId: "bc-resource-run-10", deduplication: expect.any(Object) }),
        );
        expect(queueMock.getJob).not.toHaveBeenCalled();
        expect(runWriterMock.markCancelled).not.toHaveBeenCalled();
        expect(runWriterMock.attachQueueJobMetadata).toHaveBeenCalledWith(
            expect.objectContaining({ runId: 10, queueJobId: "bc-resource-run-10" }),
        );
    });

    it.each(["read failure", "missing job", "missing run ID", "missing run"])(
        "rejects unresolved canonical identity: %s", async (scenario) => {
            queueManagerMock.addJobToQueue.mockResolvedValue({ id: "job-99" });
            if (scenario === "read failure") queueMock.getJob.mockRejectedValueOnce(new Error("Redis unavailable"));
            else if (scenario === "missing job") queueMock.getJob.mockResolvedValueOnce(null);
            else queueMock.getJob.mockResolvedValueOnce({
                id: "job-99", data: scenario === "missing run ID" ? {} : { runId: "99" },
            });
            (global as any).DB_PRIMARY.BcIntegrationRun.findByPk.mockResolvedValue(null);
            await expect(enqueueBcResourceSyncUseCase.execute({ triggeredByAccountId: "account-1" }))
                .rejects.toMatchObject({ num: 503 });
            expect(runWriterMock.markCancelled).toHaveBeenCalledWith(expect.objectContaining({ runId: 10 }));
            expect(runWriterMock.attachQueueJobMetadata).not.toHaveBeenCalled();
        },
    );

    it("returns the canonical run when BullMQ deduplicates a concurrent request", async () => {
        queueManagerMock.addJobToQueue.mockResolvedValue({ id: "job-99" });
        queueMock.getJob.mockResolvedValue({
            id: "job-99",
            data: { runId: "99", triggerType: "MANUAL" },
        });
        (global as any).DB_PRIMARY.BcIntegrationRun.findByPk.mockResolvedValue({
            id: 99,
            queueJobId: "job-99",
            triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
        });

        const result = await enqueueBcResourceSyncUseCase.execute({
            triggeredByAccountId: "account-1",
        });

        expect(result).toMatchObject({
            runId: "99",
            jobId: "job-99",
            reusedActiveRun: true,
        });
        expect(runWriterMock.markCancelled).toHaveBeenCalledWith(
            expect.objectContaining({
                runId: 10,
                skippedCount: 1,
            }),
        );
        expect(runWriterMock.attachQueueJobMetadata).not.toHaveBeenCalled();
    });
});
