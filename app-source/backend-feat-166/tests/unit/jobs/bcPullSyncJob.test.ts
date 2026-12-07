import { beforeEach, describe, expect, it, vi } from 'vitest'

const queueManagerMock = vi.hoisted(() => ({
    getQueue: vi.fn(),
}))

vi.mock('../../../src/queues/QueueManager', () => ({
    default: queueManagerMock,
}))

import { QUEUE_NAMES } from '../../../src/config/BullMQConfig'
import config from '../../../src/config/AllConfig'
import { BC_PULL_SYNC_SCHEDULES, initBcPullSyncJobs } from '../../../src/jobs/BcPullSyncJob'
import {
    BC_PULL_SYNC_DOMAIN,
    BC_PULL_SYNC_TRIGGER_TYPE,
} from '../../../src/queues/QueueDeduplication'

const TIMEZONE = 'Asia/Singapore'

type MockQueue = {
    getJobScheduler: any
    upsertJobScheduler: any
}

function createMockQueue(): MockQueue {
    return {
        getJobScheduler: vi.fn().mockResolvedValue(null),
        upsertJobScheduler: vi.fn().mockResolvedValue({}),
    }
}

describe('BcPullSyncJob', () => {
    let queues: Record<string, MockQueue>

    beforeEach(() => {
        vi.clearAllMocks()

        queues = {
            [QUEUE_NAMES.BC_MASTER_PULL_SYNC]: createMockQueue(),
            [QUEUE_NAMES.BC_BSO_PULL_SYNC]: createMockQueue(),
            [QUEUE_NAMES.BC_RESOURCE_PULL_SYNC]: createMockQueue(),
        }

        queueManagerMock.getQueue.mockImplementation((queueName: string) => {
            return queues[queueName] as any
        })
    })

    it('should register BC pull schedulers with queue-specific payload contracts', async () => {
        await initBcPullSyncJobs()

        const masterCalls = queues[QUEUE_NAMES.BC_MASTER_PULL_SYNC].upsertJobScheduler.mock.calls
        const bsoCalls = queues[QUEUE_NAMES.BC_BSO_PULL_SYNC].upsertJobScheduler.mock.calls
        const resourceCalls =
            queues[QUEUE_NAMES.BC_RESOURCE_PULL_SYNC].upsertJobScheduler.mock.calls

        expect(masterCalls).toHaveLength(2)
        expect(masterCalls[0][1]).toMatchObject({
            pattern: config.env.BC_MASTER_CUSTOMER_SYNC_CRON,
            tz: TIMEZONE,
        })
        expect(masterCalls[0][2].data).toEqual({
            syncDomain: BC_PULL_SYNC_DOMAIN.CUSTOMER,
            triggerType: BC_PULL_SYNC_TRIGGER_TYPE.SCHEDULED,
        })
        expect(masterCalls[1][1]).toMatchObject({
            pattern: config.env.BC_MASTER_ITEM_SYNC_CRON,
            tz: TIMEZONE,
        })
        expect(masterCalls[1][2].data).toEqual({
            syncDomain: BC_PULL_SYNC_DOMAIN.ITEM,
            triggerType: BC_PULL_SYNC_TRIGGER_TYPE.SCHEDULED,
        })

        expect(bsoCalls).toHaveLength(1)
        expect(bsoCalls[0][1]).toMatchObject({
            pattern: config.env.BC_BSO_SYNC_CRON,
            tz: TIMEZONE,
        })
        expect(bsoCalls[0][2].data).toEqual({
            triggerType: BC_PULL_SYNC_TRIGGER_TYPE.SCHEDULED,
        })

        expect(resourceCalls).toHaveLength(1)
        expect(resourceCalls[0][1]).toMatchObject({
            pattern: config.env.BC_RESOURCE_SYNC_CRON,
            tz: TIMEZONE,
        })
        expect(resourceCalls[0][2].data).toEqual({
            triggerType: BC_PULL_SYNC_TRIGGER_TYPE.SCHEDULED,
            target: {
                tenantId: config.env.BC_TENANT_ID.trim(),
                environment: config.env.BC_ENVIRONMENT.trim(),
                companyId: config.env.BC_PRODUCTION_COMPANY_ID.trim(),
            },
        })
    })

    it('should preserve existing schedulers when pattern and timezone already match', async () => {
        Object.values(queues).forEach((queue) => {
            queue.getJobScheduler.mockImplementation((schedulerId: string) => {
                const schedule = BC_PULL_SYNC_SCHEDULES.find((item) => item.schedulerId === schedulerId)
                return Promise.resolve({
                    key: 'existing-scheduler',
                    pattern: schedule?.pattern,
                    tz: TIMEZONE,
                    template: { data: {
                        triggerType: BC_PULL_SYNC_TRIGGER_TYPE.SCHEDULED,
                        target: {
                            tenantId: config.env.BC_TENANT_ID.trim(),
                            environment: config.env.BC_ENVIRONMENT.trim(),
                            companyId: config.env.BC_PRODUCTION_COMPANY_ID.trim(),
                        },
                    } },
                })
            })
        })

        await initBcPullSyncJobs()

        expect(queues[QUEUE_NAMES.BC_MASTER_PULL_SYNC].upsertJobScheduler).not.toHaveBeenCalled()
        expect(queues[QUEUE_NAMES.BC_BSO_PULL_SYNC].upsertJobScheduler).not.toHaveBeenCalled()
        expect(queues[QUEUE_NAMES.BC_RESOURCE_PULL_SYNC].upsertJobScheduler).not.toHaveBeenCalled()
    })

    it('should update existing schedulers when pattern or timezone differs', async () => {
        Object.values(queues).forEach((queue) => {
            queue.getJobScheduler.mockResolvedValue({
                key: 'existing-scheduler',
                pattern: '0 0 0 * * *',
                tz: 'UTC',
            })
        })

        await initBcPullSyncJobs()

        expect(queues[QUEUE_NAMES.BC_MASTER_PULL_SYNC].upsertJobScheduler).toHaveBeenCalledTimes(2)
        expect(queues[QUEUE_NAMES.BC_BSO_PULL_SYNC].upsertJobScheduler).toHaveBeenCalledTimes(1)
        expect(queues[QUEUE_NAMES.BC_RESOURCE_PULL_SYNC].upsertJobScheduler).toHaveBeenCalledTimes(1)
    })

    it.each(['missing', 'stale'])('refreshes a %s Resource target without changing cron', async (scenario) => {
        const schedule = BC_PULL_SYNC_SCHEDULES.find(item => item.queueName === QUEUE_NAMES.BC_RESOURCE_PULL_SYNC)!
        queues[QUEUE_NAMES.BC_RESOURCE_PULL_SYNC].getJobScheduler.mockResolvedValue({
            pattern: schedule.pattern, tz: TIMEZONE,
            template: scenario === 'missing' ? undefined : { data: {
                triggerType: BC_PULL_SYNC_TRIGGER_TYPE.SCHEDULED,
                target: { tenantId: 'old-tenant', environment: 'old-environment', companyId: 'old-company' },
            } },
        })
        await initBcPullSyncJobs()
        expect(queues[QUEUE_NAMES.BC_RESOURCE_PULL_SYNC].upsertJobScheduler).toHaveBeenCalledTimes(1)
    })

    it('normalizes the Resource scheduler target', async () => {
        const original = {
            BC_TENANT_ID: config.env.BC_TENANT_ID,
            BC_ENVIRONMENT: config.env.BC_ENVIRONMENT,
            BC_PRODUCTION_COMPANY_ID: config.env.BC_PRODUCTION_COMPANY_ID,
        }
        Object.assign(config.env, { BC_TENANT_ID: ' tenant ', BC_ENVIRONMENT: ' Sandbox ', BC_PRODUCTION_COMPANY_ID: ' company ' })
        try {
            await initBcPullSyncJobs()
            expect(queues[QUEUE_NAMES.BC_RESOURCE_PULL_SYNC].upsertJobScheduler.mock.calls[0][2].data.target)
                .toEqual({ tenantId: 'tenant', environment: 'Sandbox', companyId: 'company' })
        } finally {
            Object.assign(config.env, original)
        }
    })
})
