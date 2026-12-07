import { beforeEach, describe, expect, it, vi } from 'vitest'

const queueMock = vi.hoisted(() => ({ upsertJobScheduler: vi.fn(), getJobScheduler: vi.fn() }))
const getQueueMock = vi.hoisted(() => vi.fn(() => queueMock))
const hasAllMock = vi.hoisted(() => vi.fn())

vi.mock('../../../src/queues/QueueManager', () => ({ default: { getQueue: getQueueMock } }))
vi.mock('../../../src/config/AllConfig', () => ({ default: { env: { RBAC_ENFORCEMENT: true } } }))
vi.mock('../../../src/helpers/LangHelper', () => ({ langHelper: { t: (key: string) => key } }))
vi.mock('../../../src/helpers/PermissionCheckHelper', () => ({ permissionCheckHelper: { hasAll: hasAllMock } }))
vi.mock('../../../src/middlewares/AuthMiddleware', () => ({ default: vi.fn() }))
vi.mock('../../../src/controllers/api/JobSchedulerController', () => ({ default: class {
    handleUpsert() {}
    handleDelete() {}
    handleRead() {}
    handleReadAll() {}
} }))

import router from '../../../src/routes/v1/JobSchedulerRouter'
import { QUEUE_NAMES } from '../../../src/config/BullMQConfig'
import { PERMISSION_CODE } from '../../../src/constants/permissions'
import { upsertJobSchedulerUseCase } from '../../../src/usecases/jobScheduler/UpsertJobSchedulerUseCase'

// Exercise the actual route guard and permission middleware without HTTP, DB or Redis.
function checkMutationPermission(method: 'post' | 'delete', queueName: string): Promise<unknown> {
    const layer = (router as any).stack.find((item: any) => item.route?.methods[method])
    const guard = layer.route.stack[1].handle
    return new Promise(resolve => guard(
        { method: method.toUpperCase(), body: { queueName }, query: { queueName } },
        { locals: { userActive: { RoleId: 'role-1' } } },
        (error?: unknown) => resolve(error),
    ))
}

describe('Job scheduler Resource and retired PO guards', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        hasAllMock.mockResolvedValue(false)
        queueMock.upsertJobScheduler.mockResolvedValue(undefined)
        queueMock.getJobScheduler.mockResolvedValue({ key: 'scheduler-1' })
    })

    it.each(['post', 'delete'] as const)('denies Resource %s without manage permission', async method => {
        expect(await checkMutationPermission(method, QUEUE_NAMES.BC_RESOURCE_PULL_SYNC))
            .toMatchObject({ num: 403 })
        expect(hasAllMock).toHaveBeenCalledWith('role-1', [PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE])
    })

    it.each(['post', 'delete'] as const)('allows Resource %s with manage permission', async method => {
        hasAllMock.mockResolvedValue(true)
        expect(await checkMutationPermission(method, QUEUE_NAMES.BC_RESOURCE_PULL_SYNC)).toBeUndefined()
    })

    it.each(['post', 'delete'] as const)('preserves other queues on %s', async method => {
        expect(await checkMutationPermission(method, QUEUE_NAMES.BC_MASTER_PULL_SYNC)).toBeUndefined()
        expect(hasAllMock).not.toHaveBeenCalled()
    })

    it('rejects legacy PO scheduler upsert before accessing Redis', async () => {
        await expect(upsertJobSchedulerUseCase.execute({
            schedulerId: 'bc-prod-order-pull-daily', queueName: QUEUE_NAMES.BC_PROD_ORDER_PULL_SYNC,
        })).rejects.toMatchObject({ num: 400, message: 'BcProdOrderPullDisabled' })
        expect(getQueueMock).not.toHaveBeenCalled()
    })

    it('preserves upsert for supported queues', async () => {
        await expect(upsertJobSchedulerUseCase.execute({
            schedulerId: 'resource-test', queueName: QUEUE_NAMES.BC_RESOURCE_PULL_SYNC,
        })).resolves.toMatchObject({ schedulerId: 'resource-test' })
        expect(queueMock.upsertJobScheduler).toHaveBeenCalledTimes(1)
    })
})
