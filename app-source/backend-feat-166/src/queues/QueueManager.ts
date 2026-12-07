/* eslint-disable security/detect-object-injection */
import { JobsOptions, Queue } from 'bullmq'

import { internalError } from '../helpers/ErrorHelper'
import { logError } from '../telemetry/logger'
import config from '../config/AllConfig'
import bullMQSettings from '../config/BullMQConfig'
import RedisManager from '../helpers/redis/RedisManager'
import { safeExecute } from '../helpers/SafeExecute'

class QueueManager {
  private static instances: Record<string, Queue> = {}

  /**
   * Retrieves a Queue instance using the singleton pattern.
   * Ensures that each queue is instantiated only once.
   *
   * @param queueName - The name of the queue.
   * @returns The queue instance.
   */
  public static getQueue(queueName: keyof typeof bullMQSettings): Queue {
    if (!this.instances[queueName]) {
      this.instances[queueName] = new Queue(queueName, {
        connection: RedisManager.getClient(),
        // Keep domain queue names unchanged; BullMQ prefix isolates shared Redis deployments.
        prefix: config.env.BULLMQ_PREFIX || undefined,
        defaultJobOptions: bullMQSettings[queueName] || {},
      })
    }
    return this.instances[queueName]
  }

  /**
   * Adds a single job to a queue with error handling.
   * If the job fails to be added, logs the error to MongoDB (fire-and-forget).
   *
   * @param queueName - The name of the queue.
   * @param jobData - The job payload.
   */
  public static async addJobToQueue(
    queueName: keyof typeof bullMQSettings,
    jobData: any,
    opts?: JobsOptions
  ) {
    try {
      const queue = this.getQueue(queueName)
      return await queue.add(queueName, jobData, opts)
      // winstonLogger.info(`Job added to queue: ${queueName}`)
    } catch (error: any) {
      logError('Queue.Manager', 'addJobToQueue', error)

      throw internalError(`Failed to add job to ${queueName}`)
    }
  }

  /**
   * Adds multiple jobs to a queue in bulk with error handling.
   * Logs the error to MongoDB (fire-and-forget) if adding jobs fails.
   *
   * @param queueName - The name of the queue.
   * @param jobs - Array of job objects { name, data, options }.
   */
  public static async addBulkJobs(
    queueName: keyof typeof bullMQSettings,
    jobs: { name: string; data: any; opts?: JobsOptions }[]
  ) {
    try {
      const queue = this.getQueue(queueName)
      await queue.addBulk(jobs)
      // winstonLogger.info(`Bulk jobs added to queue: ${queueName}`)
    } catch (error: any) {
      logError('Queue.Manager', 'AddBulk', error)

      throw internalError(`Failed to add bulk jobs to ${queueName}`)
    }
  }

  /**
   * Gets the status of a queue including job counts.
   *
   * @param queueName - The name of the queue.
   * @returns Queue status including job counts.
   */
  public static async getQueueStatus(queueName: keyof typeof bullMQSettings) {
    try {
      const queue = this.getQueue(queueName)
      const [isPaused, jobCounts] = await Promise.all([
        queue.isPaused(),
        queue.getJobCounts(),
      ])

      return {
        queueName,
        isPaused,
        ...jobCounts,
      }
    } catch (error) {
      logError('Queue.Manager', 'GetStatus', error)
      throw internalError(`Failed to fetch status for ${queueName}`)
    }
  }

  /**
   * Controls pause and resume actions for a queue.
   *
   * @param queueName - The name of the queue.
   * @param action - The action to perform: "pause" or "resume".
   */
  public static async controlQueue(
    queueName: keyof typeof bullMQSettings,
    action: 'pause' | 'resume',
    actorId: string
  ) {
    try {
      const queue = this.getQueue(queueName)
      if (action === 'pause') {
        await queue.pause()
      } else {
        await queue.resume()
      }

      // winstonLogger.info(`Queue ${queueName} ${action}d successfully`)
    } catch (error) {
      logError('Queue.Manager', 'Control', error)
      throw internalError(`Failed to ${action} queue: ${queueName}`)
    }
  }

  /**
   * Removes all waiting jobs from the queue.
   *
   * @param queueName - The name of the queue.
   */
  public static async drainQueue(
    queueName: keyof typeof bullMQSettings,
    actorId: string
  ) {
    try {
      const queue = this.getQueue(queueName)
      await queue.drain()
      // winstonLogger.info(
      //   `Queue ${queueName} drained (all waiting jobs removed).`
      // )
    } catch (error) {
      logError('Queue.Manager', 'Drain', error)
      throw internalError(`Failed to drain queue: ${queueName}`)
    }
  }

  /**
   * Cleans completed or failed jobs from a queue.
   *
   * @param queueName - The name of the queue.
   * @param grace - Minimum age (in milliseconds) for jobs to be eligible for cleanup.
   * @param limit - Maximum number of jobs to clean.
   * @param type - The type of jobs to clean.
   */
  public static async cleanQueue(
    queueName: keyof typeof bullMQSettings,
    formData: {
      grace: number
      limit: number
      type:
      | 'completed'
      | 'wait'
      | 'active'
      | 'paused'
      | 'prioritized'
      | 'delayed'
      | 'failed'
    },
    actorId: string
  ) {
    try {
      const queue = this.getQueue(queueName)
      await queue.clean(formData.grace, formData.limit, formData.type)
      // winstonLogger.info(
      //   `Queue ${queueName} cleaned (${type} jobs older than ${grace}ms removed).`
      // )

    } catch (error) {
      logError('Queue.Manager', 'Clean', error)
      throw internalError(`Failed to clean queue: ${queueName}`)
    }
  }

  /**
   * Completely removes all jobs and history from a queue.
   * **This action is irreversible**.
   *
   * @param queueName - The name of the queue.
   * @param force - If true, forces deletion without confirmation.
   */
  public static async obliterateQueue(
    queueName: keyof typeof bullMQSettings,
    actorId: string
  ) {
    try {
      const queue = this.getQueue(queueName)
      await queue.obliterate({ force: true })
      // winstonLogger.info(
      //   `Queue ${queueName} has been obliterated (all jobs and history removed).`
      // )
    } catch (error) {
      logError('Queue.Manager', 'Obliterate', error)
      throw internalError(`Failed to obliterate queue: ${queueName}`)
    }
  }

  /**
   * Adds a single job to a queue after the transaction is committed.
   * If no transaction is provided, the job is added immediately.
   *
   * @param queueName - The name of the queue.
   * @param jobData - The job payload.
   * @param sequelizeOptions - Optional Sequelize options (may include transaction).
   * @param opts - Optional BullMQ job options.
   */
  public static enqueueAfterCommit(
    queueName: keyof typeof bullMQSettings,
    jobData: any,
    sequelizeOptions?: { transaction?: any },
    opts?: JobsOptions
  ) {
    const run = () => this.addJobToQueue(queueName, jobData, opts)
    if (sequelizeOptions?.transaction) {
      sequelizeOptions.transaction.afterCommit(run)
    } else {
      run()
    }
  }

  /**
   * Adds a single job to a queue after the transaction is committed,
   * and logs any error silently without throwing.
   *
   * This is useful for background tasks where failure shouldn't block the flow.
   *
  //  * @param context - Logging context name (for traceability).
   * @param queueName - The name of the queue.
   * @param jobData - The job payload.
   * @param sequelizeOptions - Optional Sequelize options (may include transaction).
   * @param opts - Optional BullMQ job options.
   */
  public static enqueueSilentlyAfterCommit(
    // context: string,
    queueName: keyof typeof bullMQSettings,
    jobData: any,
    sequelizeOptions?: { transaction?: any },
    opts?: JobsOptions
  ) {
    const run = async () => {
      await safeExecute(this.addJobToQueue(queueName, jobData, opts))
      // if (err) {
      //   logError(context, 'enqueueSilentlyAfterCommit', err)
      // }
    }

    if (sequelizeOptions?.transaction) {
      sequelizeOptions.transaction.afterCommit(run)
    } else {
      run()
    }
  }
}

export default QueueManager
