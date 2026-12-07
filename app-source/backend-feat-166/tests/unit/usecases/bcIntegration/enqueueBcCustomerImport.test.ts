import { beforeEach, describe, expect, it, vi } from 'vitest'

const queueManagerMock = vi.hoisted(() => ({
    addJobToQueue: vi.fn(),
    getQueue: vi.fn(),
}))

vi.mock('../../../../src/queues/QueueManager', () => ({
    default: queueManagerMock,
}))

import { QUEUE_NAMES } from '../../../../src/config/BullMQConfig'
import { enqueueBcCustomerImportUseCase } from '../../../../src/usecases/bcIntegration/customer/EnqueueBcCustomerImportUseCase'
import { BC_CUSTOMER_IMPORT_TRIGGER_TYPE } from '../../../../src/usecases/bcIntegration/customer/BcCustomerImportTypes'
import { installMockBcIntegrationRunDb } from '../../../mocks/MockBcIntegrationRun'

describe('EnqueueBcCustomerImportUseCase', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        installMockBcIntegrationRunDb({ id: 201 })
        queueManagerMock.addJobToQueue.mockResolvedValue({ id: 'job-123' })
    })

    it('should enqueue one import job for normalized unique customer numbers', async () => {
        const result = await enqueueBcCustomerImportUseCase.execute({
            data: {
                customerNos: [' c-00002 ', 'C-00001', 'C-00001'],
            },
            triggeredByAccountId: 'account-1',
        })

        expect(queueManagerMock.addJobToQueue).toHaveBeenCalledWith(
            QUEUE_NAMES.BC_CUSTOMER_IMPORT,
            {
                runId: '201',
                customerNos: ['C-00001', 'C-00002'],
                triggerType: BC_CUSTOMER_IMPORT_TRIGGER_TYPE.MANUAL,
                triggeredByAccountId: 'account-1',
            },
            {
                deduplication: {
                    id: 'bc-customer-import:C-00001,C-00002',
                },
                removeOnComplete: {
                    age: 300,
                    count: 1000,
                },
            }
        )
        expect(result).toEqual({
            runId: '201',
            queueName: QUEUE_NAMES.BC_CUSTOMER_IMPORT,
            jobId: 'job-123',
            triggerType: BC_CUSTOMER_IMPORT_TRIGGER_TYPE.MANUAL,
            customerNos: ['C-00001', 'C-00002'],
            deduplicationId: 'bc-customer-import:C-00001,C-00002',
            reusedActiveRun: false,
        })
    })

    it('should reject more than 5 selected customers', async () => {
        await expect(
            enqueueBcCustomerImportUseCase.execute({
                data: {
                    customerNos: ['C-1', 'C-2', 'C-3', 'C-4', 'C-5', 'C-6'],
                },
                triggeredByAccountId: 'account-1',
            })
        ).rejects.toMatchObject({
            num: 422,
        })
        expect(queueManagerMock.addJobToQueue).not.toHaveBeenCalled()
    })

    it('should reject when queue does not return a job id', async () => {
        queueManagerMock.addJobToQueue.mockResolvedValue(undefined)

        await expect(
            enqueueBcCustomerImportUseCase.execute({
                data: {
                    customerNos: ['C-00001'],
                },
                triggeredByAccountId: 'account-1',
            })
        ).rejects.toMatchObject({
            num: 500,
        })
    })
})
