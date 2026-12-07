import QueueManager from "../queues/QueueManager";
import config from "../config/AllConfig";
import bullMQSettings, {
    QUEUE_NAMES,
    type TypeQueueName,
} from "../config/BullMQConfig";
import logger from "../telemetry/logger";
import {
    BC_PULL_SYNC_DOMAIN,
    BC_PULL_SYNC_TRIGGER_TYPE,
    type TypeBcPullSyncDomain,
    type TypeBcPullSyncTriggerType,
} from "../queues/QueueDeduplication";

const TIMEZONE = "Asia/Singapore";

type BcPullSyncSchedule = {
    schedulerId: string;
    queueName: TypeQueueName;
    jobName: string;
    domain: TypeBcPullSyncDomain;
    pattern: string;
};

export type BcMasterPullSyncJobData = {
    syncDomain?: TypeBcPullSyncDomain | string;
    triggerType?: TypeBcPullSyncTriggerType | string;
    triggeredByAccountId?: string;
    target?: {
        tenantId: string;
        environment: string;
        companyId: string;
    };
};

// Location is intentionally excluded for MVP based on PM confirmation.
// Schedules are registered by backend; execution stays in the integration worker.
export const BC_PULL_SYNC_SCHEDULES: BcPullSyncSchedule[] = [
    {
        schedulerId: "bc-master-customer-pull-daily",
        queueName: QUEUE_NAMES.BC_MASTER_PULL_SYNC,
        jobName: "bc-master-pull-sync",
        domain: BC_PULL_SYNC_DOMAIN.CUSTOMER,
        pattern: config.env.BC_MASTER_CUSTOMER_SYNC_CRON,
    },
    {
        schedulerId: "bc-master-item-pull-daily",
        queueName: QUEUE_NAMES.BC_MASTER_PULL_SYNC,
        jobName: "bc-master-pull-sync",
        domain: BC_PULL_SYNC_DOMAIN.ITEM,
        pattern: config.env.BC_MASTER_ITEM_SYNC_CRON,
    },
    {
        schedulerId: "bc-bso-pull-daily",
        queueName: QUEUE_NAMES.BC_BSO_PULL_SYNC,
        jobName: "bc-bso-pull-sync",
        domain: BC_PULL_SYNC_DOMAIN.BLANKET_SALES_ORDER,
        pattern: config.env.BC_BSO_SYNC_CRON,
    },
    {
        schedulerId: "bc-resource-pull-daily",
        queueName: QUEUE_NAMES.BC_RESOURCE_PULL_SYNC,
        jobName: "bc-resource-pull-sync",
        domain: BC_PULL_SYNC_DOMAIN.RESOURCE,
        pattern: config.env.BC_RESOURCE_SYNC_CRON,
    },
];

/**
 * Register BC pull sync schedulers.
 * Safe for multi-instance startup because each scheduler is checked/upserted by id.
 */
export async function initBcPullSyncJobs(): Promise<void> {
    for (const schedule of BC_PULL_SYNC_SCHEDULES) {
        // Step 1: resolve queue and check existing scheduler by stable id.
        const queue = QueueManager.getQueue(QUEUE_NAMES[schedule.queueName]);
        const existing = await queue.getJobScheduler(schedule.schedulerId);

        // Step 2: keep repeatable job payload small. Worker fetches BC/DB data.
        // The shared master queue needs syncDomain. Resource also needs the configured target.
        const data: BcMasterPullSyncJobData = {
            triggerType: BC_PULL_SYNC_TRIGGER_TYPE.SCHEDULED,
        };

        if (schedule.queueName === QUEUE_NAMES.BC_MASTER_PULL_SYNC) {
            data.syncDomain = schedule.domain;
        }
        if (schedule.queueName === QUEUE_NAMES.BC_RESOURCE_PULL_SYNC) {
            data.target = {
                tenantId: config.env.BC_TENANT_ID.trim(),
                environment: config.env.BC_ENVIRONMENT.trim(),
                companyId: config.env.BC_PRODUCTION_COMPANY_ID.trim(),
            };
        }

        const savedData = existing?.template?.data as BcMasterPullSyncJobData | undefined;
        // Resource binds its target at enqueue time, so refresh stale templates even with unchanged cron.
        const resourceTemplateChanged = schedule.queueName === QUEUE_NAMES.BC_RESOURCE_PULL_SYNC && (
            savedData?.triggerType !== data.triggerType ||
            savedData?.target?.tenantId !== data.target?.tenantId ||
            savedData?.target?.environment !== data.target?.environment ||
            savedData?.target?.companyId !== data.target?.companyId
        );
        const shouldUpsert =
            !existing ||
            existing.pattern !== schedule.pattern ||
            existing.tz !== TIMEZONE ||
            resourceTemplateChanged;

        if (shouldUpsert) {
            // Step 3: create or update scheduler so Redis follows the configured cron.
            await queue.upsertJobScheduler(
                schedule.schedulerId,
                { pattern: schedule.pattern, tz: TIMEZONE },
                {
                    name: schedule.jobName,
                    data,
                    opts: bullMQSettings[QUEUE_NAMES[schedule.queueName]],
                },
            );

            logger.info(
                `BC pull sync job ${existing ? "updated" : "initialized"}`,
                {
                    context: "Job.BcPullSync.Init",
                    schedulerId: schedule.schedulerId,
                    queueName: schedule.queueName,
                    domain: schedule.domain,
                    pattern: schedule.pattern,
                    timezone: TIMEZONE,
                    previousPattern: existing?.pattern,
                    previousTimezone: existing?.tz,
                },
            );
        } else {
            logger.info("BC pull sync job already exists", {
                context: "Job.BcPullSync.Exists",
                schedulerId: schedule.schedulerId,
                queueName: schedule.queueName,
                domain: schedule.domain,
            });
        }
    }
}
