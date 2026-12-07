/** Lanaya v1 internal contract. Keep BE and worker copies identical.
 * Constants/types only: importing this file never registers a queue or scheduler.
 */
export const BC_RESOURCE_SYNC_JOB = {
    QUEUE: "BC_RESOURCE_PULL_SYNC",
    DOMAIN: "RESOURCE",
    NAME: "BC_RESOURCE_PULL_SYNC",
    SCHEDULER_ID: "bc-resource-pull-daily",
    CRON: "0 0 3 * * *",
    TIMEZONE: "Asia/Singapore",
} as const;

export interface BcResourceSyncTarget {
    tenantId: string;
    environment: string;
    companyId: string;
}

/** Server-configured target; reject execution if it disagrees with worker config.
 * Scheduled jobs may omit runId; canonical run is established under the target lock.
 * Native scheduled job and manual queue.add use NAME; no payload data from FE.
 */
export interface BcResourceSyncJobData {
    runId?: string;
    syncDomain: "RESOURCE";
    triggerType: "MANUAL" | "SCHEDULED" | "RETRY";
    triggeredByAccountId?: string;
    target: BcResourceSyncTarget;
    retryOfRunId?: string;
}

/** Stored under run.context.resourceSync. Capture baseline once at worker initialization.
 * All run IDs remain strings at the boundary; LastPublishedRunId is a DB BIGINT.
 * Automatic retry reuses this baseline; manual retry links its prior run.
 * Manual dedup key: bc-pull-sync:RESOURCE:<tenantId>:<environment>:<companyId>
 * (trim server target strings consistently). Scheduler templates do not use dedup.
 */
export interface BcResourceSyncRunContext {
    resourceSync: {
        target: BcResourceSyncTarget;
        baselineSnapshotVersion?: number;
        retryOfRunId?: string;
    };
}
