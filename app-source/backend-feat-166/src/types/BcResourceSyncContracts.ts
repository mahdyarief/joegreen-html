export interface BcResourceSyncEnqueueResult {
    runId: string;
    queueName: "BC_RESOURCE_PULL_SYNC";
    jobId: string | null;
    triggerType: "MANUAL" | "RETRY";
    deduplicationId: string;
    reusedActiveRun: boolean;
}
/** Operational queue state and the last successful publication identity. */
export interface BcResourceSyncStatus {
    queueName: "BC_RESOURCE_PULL_SYNC";
    isQueuedOrRunning: boolean;
    counts: { waiting: number; active: number; delayed: number };
    lastSuccess: {
        runId: string;
    } | null;
}
