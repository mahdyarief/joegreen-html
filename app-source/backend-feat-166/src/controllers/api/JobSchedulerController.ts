import { Request, Response } from 'express'
import ApiController from '../../core/ApiController'
import { langHelper } from '../../helpers/LangHelper'
import {
    upsertJobSchedulerUseCase,
    listJobSchedulersUseCase,
    getJobSchedulerUseCase,
    deleteJobSchedulerUseCase,
} from '../../usecases/jobScheduler'

/**
 * JobSchedulerController — Admin CRUD for BullMQ job schedulers
 * Thin controller that delegates to UseCases
 */
export default class JobSchedulerController extends ApiController {
    /**
     * Create or update a job scheduler
     */
    async handleUpsert(req: Request, res: Response) {
        /*
          #swagger.auto = false
          #swagger.tags = ['JobScheduler']
          #swagger.summary = 'Create or update a job scheduler'
          #swagger.description = 'Upserts a BullMQ job scheduler. Resource scheduler mutations require settings.system_setting.manage. Full Production Order pull scheduler upsert is disabled (400 BcProdOrderPullDisabled); inspection and removal remain available. If the scheduler exists it is updated; otherwise it is created. Uses a cron pattern with 6 fields including seconds.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.requestBody = {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["schedulerId", "queueName"],
                  properties: {
                    schedulerId: {
                      type: "string",
                      description: "Unique scheduler identifier within the queue",
                      example: "cleanup-hourly"
                    },
                    queueName: {
                      type: "string",
                      enum: ["QR_BATCH_EXPORT_PDF", "SAMPLE_SCHEDULED_JOB", "UPLOAD_CLEANUP", "BC_MASTER_PULL_SYNC", "BC_BSO_PULL_SYNC", "BC_PROD_ORDER_PULL_SYNC", "BC_RESOURCE_PULL_SYNC", "BC_PUSH_OUTBOX"],
                      description: "Target queue name from QUEUE_NAMES config",
                      example: "BC_MASTER_PULL_SYNC"
                    },
                    pattern: {
                      type: "string",
                      nullable: true,
                      description: "Cron expression (6-field: sec min hr dom mon dow). Defaults to \"0 0 * * * *\" (every hour) if omitted.",
                      example: "0 30 9 * * 1-5"
                    },
                    jobTemplate: {
                      type: "object",
                      nullable: true,
                      description: "Template for jobs produced by this scheduler",
                      properties: {
                        name: {
                          type: "string",
                          nullable: true,
                          description: "Job name for worker discrimination",
                          example: "daily-report"
                        },
                        data: {
                          type: "object",
                          nullable: true,
                          description: "Arbitrary job payload data",
                          example: { "reportType": "sales", "format": "pdf" }
                        },
                        opts: {
                          type: "object",
                          nullable: true,
                          description: "BullMQ job options (attempts, backoff, removeOnComplete, etc.)",
                          example: { "attempts": 3, "backoff": { "type": "exponential", "delay": 1000 }, "removeOnComplete": 100 }
                        }
                      }
                    }
                  }
                },
                examples: {
                  "Simple Cron": {
                    summary: "Hourly job with no data",
                    value: {
                      "schedulerId": "health-check-hourly",
                      "queueName": "SAMPLE_SCHEDULED_JOB",
                      "pattern": "0 0 * * * *"
                    }
                  },
                  "With Template": {
                    summary: "Weekday 9:30 AM with job template and retry",
                    value: {
                      "schedulerId": "daily-report",
                      "queueName": "SAMPLE_SCHEDULED_JOB",
                      "pattern": "0 30 9 * * 1-5",
                      "jobTemplate": {
                        "name": "generate-report",
                        "data": { "reportType": "sales" },
                        "opts": { "attempts": 3, "backoff": { "type": "exponential", "delay": 1000 } }
                      }
                    }
                  }
                }
              }
            }
          }

          #swagger.responses[201] = {
              description: 'Scheduler created/updated successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Scheduler created/updated successfully", description: "Success message" },
                              data: {
                                  type: "object",
                                  description: "Upserted scheduler details",
                                  properties: {
                                      schedulerId: { type: "string", description: "Scheduler identifier", example: "daily-report" },
                                      queueName: { type: "string", enum: ["QR_BATCH_EXPORT_PDF", "SAMPLE_SCHEDULED_JOB", "UPLOAD_CLEANUP", "BC_MASTER_PULL_SYNC", "BC_BSO_PULL_SYNC", "BC_PROD_ORDER_PULL_SYNC", "BC_RESOURCE_PULL_SYNC", "BC_PUSH_OUTBOX"], description: "Queue name", example: "BC_MASTER_PULL_SYNC" },
                                      pattern: { type: "string", description: "Cron pattern used", example: "0 30 9 * * 1-5" }
                                  }
                              }
                          }
                      }
                  }
              }
          }

          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[400] = { description: 'Full Production Order pull scheduler upsert is disabled (BcProdOrderPullDisabled).', content: { 'application/json': { schema: { type: 'object', required: ['message'], properties: { message: { type: 'string', nullable: false, description: 'Localized disabled Production Order pull message.', example: 'Full Production Order pull is disabled. Sync Resources through Yard Configuration.' } } } } } }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
        */
        const result = await upsertJobSchedulerUseCase.execute(req.body)
        res.status(201).json({
            message: langHelper.t('SchedulerUpsertedSuccessfully'),
            data: result,
        })
    }

    /**
     * List all job schedulers
     */
    async handleReadAll(req: Request, res: Response) {
        /*
          #swagger.tags = ['JobScheduler']
          #swagger.summary = 'List all job schedulers'
          #swagger.description = 'Retrieves all BullMQ job schedulers across all queues, or filtered by a specific queue. Returns up to 100 schedulers per queue, sorted ascending by next execution time.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['queueName'] = {
              in: 'query',
              type: 'string',
              required: false,
              enum: ['QR_BATCH_EXPORT_PDF', 'SAMPLE_SCHEDULED_JOB', 'UPLOAD_CLEANUP', 'BC_MASTER_PULL_SYNC', 'BC_BSO_PULL_SYNC', 'BC_PROD_ORDER_PULL_SYNC', 'BC_RESOURCE_PULL_SYNC', 'BC_PUSH_OUTBOX'],
              description: 'Filter by queue name. If omitted, returns schedulers from all queues.',
              example: 'BC_MASTER_PULL_SYNC'
          }

          #swagger.responses[200] = {
              description: 'Schedulers retrieved successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                              data: {
                                  type: "object",
                                  description: "Scheduler list result",
                                  properties: {
                                      schedulers: {
                                          type: "array",
                                          description: "List of job schedulers",
                                          items: {
                                              type: "object",
                                              properties: {
                                                  schedulerId: { type: "string", description: "Scheduler identifier", example: "daily-report" },
                                                  queueName: { type: "string", enum: ["QR_BATCH_EXPORT_PDF", "SAMPLE_SCHEDULED_JOB", "UPLOAD_CLEANUP", "BC_MASTER_PULL_SYNC", "BC_BSO_PULL_SYNC", "BC_PROD_ORDER_PULL_SYNC", "BC_RESOURCE_PULL_SYNC", "BC_PUSH_OUTBOX"], description: "Queue this scheduler belongs to", example: "BC_MASTER_PULL_SYNC" },
                                                  pattern: { type: "string", nullable: true, description: "Cron pattern", example: "0 30 9 * * 1-5" },
                                                  next: { type: "integer", nullable: true, description: "Next execution timestamp (ms since epoch)", example: 1707580200000 }
                                              }
                                          }
                                      },
                                      total: { type: "integer", description: "Total number of schedulers returned", example: 3 }
                                  }
                              }
                          }
                      }
                  }
              }
          }

          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
        */
        const result = await listJobSchedulersUseCase.execute(req.query)
        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }

    /**
     * Get a single job scheduler by ID
     */
    async handleRead(req: Request, res: Response) {
        /*
          #swagger.tags = ['JobScheduler']
          #swagger.summary = 'Get a single job scheduler'
          #swagger.description = 'Retrieves details of a specific job scheduler by its ID and queue name.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['schedulerId'] = {
              in: 'path',
              type: 'string',
              required: true,
              description: 'Scheduler identifier',
              example: 'daily-report'
          }

          #swagger.parameters['queueName'] = {
              in: 'query',
              type: 'string',
              required: true,
              enum: ['QR_BATCH_EXPORT_PDF', 'SAMPLE_SCHEDULED_JOB', 'UPLOAD_CLEANUP', 'BC_MASTER_PULL_SYNC', 'BC_BSO_PULL_SYNC', 'BC_PROD_ORDER_PULL_SYNC', 'BC_RESOURCE_PULL_SYNC', 'BC_PUSH_OUTBOX'],
              description: 'Queue name where the scheduler resides',
              example: 'BC_MASTER_PULL_SYNC'
          }

          #swagger.responses[200] = {
              description: 'Scheduler retrieved successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                              data: {
                                  type: "object",
                                  description: "Job scheduler details",
                                  properties: {
                                      schedulerId: { type: "string", description: "Scheduler identifier", example: "daily-report" },
                                      queueName: { type: "string", enum: ["QR_BATCH_EXPORT_PDF", "SAMPLE_SCHEDULED_JOB", "UPLOAD_CLEANUP", "BC_MASTER_PULL_SYNC", "BC_BSO_PULL_SYNC", "BC_PROD_ORDER_PULL_SYNC", "BC_RESOURCE_PULL_SYNC", "BC_PUSH_OUTBOX"], description: "Queue name", example: "BC_MASTER_PULL_SYNC" },
                                      pattern: { type: "string", nullable: true, description: "Cron pattern (6-field: sec min hr dom mon dow)", example: "0 30 9 * * 1-5" },
                                      next: { type: "integer", nullable: true, description: "Next execution timestamp (ms since epoch)", example: 1707580200000 },
                                      endDate: { type: "string", format: "date-time", nullable: true, description: "When the scheduler stops producing jobs", example: null },
                                      tz: { type: "string", nullable: true, description: "Timezone for cron evaluation", example: null }
                                  }
                              }
                          }
                      }
                  }
              }
          }

          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
        */
        const { schedulerId } = req.params
        const result = await getJobSchedulerUseCase.execute({
            schedulerId,
            ...req.query,
        })
        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }

    /**
     * Delete a job scheduler
     */
    async handleDelete(req: Request, res: Response) {
        /*
          #swagger.tags = ['JobScheduler']
          #swagger.summary = 'Delete a job scheduler'
          #swagger.description = 'Removes a job scheduler by its ID from the specified queue. Resource scheduler mutations require settings.system_setting.manage. Legacy Production Order pull scheduler removal remains available for cutover. Returns 404 if the scheduler does not exist.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['schedulerId'] = {
              in: 'path',
              type: 'string',
              required: true,
              description: 'Scheduler identifier to delete',
              example: 'daily-report'
          }

          #swagger.parameters['queueName'] = {
              in: 'query',
              type: 'string',
              required: true,
              enum: ['QR_BATCH_EXPORT_PDF', 'SAMPLE_SCHEDULED_JOB', 'UPLOAD_CLEANUP', 'BC_MASTER_PULL_SYNC', 'BC_BSO_PULL_SYNC', 'BC_PROD_ORDER_PULL_SYNC', 'BC_RESOURCE_PULL_SYNC', 'BC_PUSH_OUTBOX'],
              description: 'Queue name where the scheduler resides',
              example: 'BC_MASTER_PULL_SYNC'
          }

          #swagger.responses[200] = {
              description: 'Scheduler deleted successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Scheduler deleted successfully", description: "Success message" }
                          }
                      }
                  }
              }
          }

          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
        */
        const { schedulerId } = req.params
        await deleteJobSchedulerUseCase.execute({
            schedulerId,
            ...req.query,
        })
        res.json({
            message: langHelper.t('SchedulerDeletedSuccessfully'),
        })
    }
}
