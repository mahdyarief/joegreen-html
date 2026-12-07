// import { initSampleScheduledJob } from './SampleScheduledJob'
import { initBcPullSyncJobs } from './BcPullSyncJob'
import { initUploadCleanupJob } from './UploadCleanupJob'
import logger from '../telemetry/logger'

/**
 * Initialize all startup jobs (scheduled/repeatable).
 * Called from app.ts after server listen.
 * Each job registration is idempotent and safe for multi-instance deployment.
 */
export async function initJobs(): Promise<void> {
    try {
        // await initSampleScheduledJob()
        await initBcPullSyncJobs()
        await initUploadCleanupJob()

        logger.info('All startup jobs initialized', { context: 'Jobs.Init' })
    } catch (error) {
        // Non-blocking: log error but don't crash the server
        logger.error('Failed to initialize startup jobs', {
            context: 'Jobs.Init.Error',
            error: error instanceof Error ? error.message : error,
        })
    }
}
