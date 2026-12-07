import QueueManager from '../queues/QueueManager'
import config from '../config/AllConfig'
import bullMQSettings, { QUEUE_NAMES } from '../config/BullMQConfig'
import logger from '../telemetry/logger'

const SCHEDULER_ID = 'upload-cleanup-daily'
const TIMEZONE = 'Asia/Singapore'

/**
 * Register upload cleanup scheduled job on startup.
 * Removes orphan uploads:
 *   - PENDING records older than 24h (abandoned uploads)
 *   - DELETED records older than 24h (replaced/removed files)
 *
 * Idempotent: creates the scheduler when missing and updates it when env cron changes.
 * Safe for multi-instance (Cloud Run scaling).
 */
export async function initUploadCleanupJob(): Promise<void> {
    const queue = QueueManager.getQueue(QUEUE_NAMES.UPLOAD_CLEANUP)
    const pattern = config.env.UPLOAD_CLEANUP_CRON

    // Keep Redis scheduler state aligned with env-driven deployment schedules.
    const existing = await queue.getJobScheduler(SCHEDULER_ID)
    const shouldUpsert = !existing || existing.pattern !== pattern || existing.tz !== TIMEZONE

    if (shouldUpsert) {
        await queue.upsertJobScheduler(
            SCHEDULER_ID,
            { pattern, tz: TIMEZONE },
            {
                name: 'upload-cleanup',
                data: {},
                opts: bullMQSettings[QUEUE_NAMES.UPLOAD_CLEANUP],
            }
        )

        logger.info(`Upload cleanup job ${existing ? 'updated' : 'initialized'}`, {
            context: 'Job.UploadCleanup.Init',
            schedulerId: SCHEDULER_ID,
            pattern,
            timezone: TIMEZONE,
            previousPattern: existing?.pattern,
            previousTimezone: existing?.tz,
        })
    } else {
        logger.info('Upload cleanup job already exists', {
            context: 'Job.UploadCleanup.Exists',
            schedulerId: SCHEDULER_ID,
        })
    }
}
