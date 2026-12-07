import QueueManager from '../queues/QueueManager'
import { QUEUE_NAMES } from '../config/BullMQConfig'
import logger from '../telemetry/logger'

const SCHEDULER_ID = 'sample-hourly-job'
const DEFAULT_PATTERN = '0 0 * * * *' // Every hour (sec min hr dom mon dow)

/**
 * Register sample scheduled job on startup.
 * Idempotent — preserves existing scheduler if already created (e.g. via admin API).
 * Safe for multi-instance (Cloud Run scaling).
 */
export async function initSampleScheduledJob(): Promise<void> {
    const queue = QueueManager.getQueue(QUEUE_NAMES.SAMPLE_SCHEDULED_JOB)

    // Check if scheduler exists (preserve manual config via API)
    const existing = await queue.getJobScheduler(SCHEDULER_ID)

    if (!existing) {
        await queue.upsertJobScheduler(
            SCHEDULER_ID,
            { pattern: DEFAULT_PATTERN },
            {
                name: 'sample-job',
                data: { source: 'startup' },
                opts: {
                    attempts: 3,
                    backoff: {
                        type: 'exponential',
                        delay: 10000,
                    },
                    removeOnComplete: true,
                    removeOnFail: { age: 604800 },
                },
            }
        )

        logger.info('Sample scheduled job initialized', {
            context: 'Job.SampleScheduled.Init',
            schedulerId: SCHEDULER_ID,
            pattern: DEFAULT_PATTERN,
        })
    } else {
        logger.info('Sample scheduled job already exists (preserved)', {
            context: 'Job.SampleScheduled.Exists',
            schedulerId: SCHEDULER_ID,
        })
    }
}
