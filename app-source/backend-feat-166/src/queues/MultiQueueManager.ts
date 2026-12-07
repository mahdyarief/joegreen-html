/* eslint-disable security/detect-object-injection */
import { FlowProducer, JobsOptions } from 'bullmq'

import { internalError } from '../helpers/ErrorHelper'
import { logError } from '../telemetry/logger'
import config from '../config/AllConfig'
import bullMQSettings, { TypeQueueName } from '../config/BullMQConfig'
import RedisManager from '../helpers/redis/RedisManager'

class MultiQueueManager {
  private static instance: FlowProducer

  /**
   * Retrieves a singleton instance of FlowProducer using the shared Redis connection.
   * Ensures only one FlowProducer is created to optimize Redis connection usage.
   *
   * @returns {FlowProducer} The singleton FlowProducer instance.
   */
  private static getFlowProducer(): FlowProducer {
    if (!this.instance) {
      this.instance = new FlowProducer({
        connection: RedisManager.getClient(),
        // Must match Queue/Worker prefixes so flow children land in the same namespace.
        prefix: config.env.BULLMQ_PREFIX || undefined,
      })
    }
    return this.instance
  }

  /**
   * Adds multiple jobs to multiple queues atomically (single roundtrip to Redis).
   * If any job fails to be queued, none of the jobs will be added.
   *
   * @param {Array} jobs - Array of job definitions to be added.
   * @param {string} jobs[].name - The name of the job.
   * @param {QueueName} jobs[].queueName - The queue name to which the job will be added.
   * @param {*} jobs[].data - The job payload data.
   * @param {JobsOptions} [jobs[].opts] - Optional BullMQ job options to override defaults.
   *
   * @throws {ResponseError.InternalServer} When failing to add jobs to queues.
   */
  public static async addJobs(
    jobs: {
      name: string
      queueName: TypeQueueName
      data: any
      opts?: JobsOptions
    }[]
  ) {
    try {
      await this.getFlowProducer().addBulk(
        jobs.map((job) => ({
          name: job.name,
          queueName: job.queueName,
          data: job.data,
          // Merge default config with custom opts
          opts: {
            ...(bullMQSettings[job.queueName] || {}),
            ...(job.opts || {}),
          },
        }))
      )
    } catch (error: any) {
      logError('Queue.MultiManager', 'AddJobs', error)

      // Non-blocking error logging to MongoDB
      // fireAndForget('MultiQueueManager:addJobs', () =>
      //   QueueLogModel.create({
      //     source: 'backend',
      //     eventType: QueueLogEventType.QUEUE_ERROR,
      //     action: 'addJobs',
      //     errorMessage: error.message,
      //     // Store jobId in dedicated field only if single job provided
      //     //   jobId: jobs.length === 1 ? (jobs[0].opts?.jobId ?? null) : null,
      //     // Payload stores minimal structured job details for debugging
      //     payload: {
      //       jobs: jobs.map((j) => ({
      //         name: j.name,
      //         queueName: j.queueName,
      //         data: j.data,
      //       })),
      //     },
      //   })
      // )

      throw internalError('Failed to add multi-queue jobs')
    }
  }
}

export default MultiQueueManager
