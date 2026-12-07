import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../src/usecases/order', () => ({
  listAvailableProductsUseCase: { execute: vi.fn() },
  createOrderUseCase: { execute: vi.fn() },
  listOrdersUseCase: { execute: vi.fn() },
  getOrderUseCase: { execute: vi.fn() },
  getOrderConfigUseCase: { execute: vi.fn() },
  updateOrderUseCase: { execute: vi.fn() },
  allowCustomerEditUseCase: { execute: vi.fn() },
  cancelOrderUseCase: { execute: vi.fn() },
  updateOrderShippingAddressUseCase: { execute: vi.fn() },
  printOrderPdfUseCase: { execute: vi.fn() },
  customerApprovalUseCase: { execute: vi.fn() },
  adminApprovalUseCase: { execute: vi.fn() },
  markOnDeliveryUseCase: { execute: vi.fn() },
  markDeliveredUseCase: { execute: vi.fn() },
  retryBcSoStagingUseCase: { execute: vi.fn() },
}))

vi.mock('../../../src/usecases/orderStatusLog', () => ({
  listOrderStatusLogsUseCase: { execute: vi.fn() },
}))

vi.mock('../../../src/usecases/orderReplacementClaim', () => ({
  listOrderReplacementClaimsByOrderUseCase: { execute: vi.fn() },
}))

vi.mock('../../../src/helpers/PermissionCheckHelper', () => ({
  permissionCheckHelper: {
    hasAll: vi.fn(),
    getRolePermissionCodes: vi.fn(),
  },
}))

vi.mock('../../../src/config/AllConfig', () => ({
  default: {
    const: {
      APP_NAME: 'JoeGreen Panel',
      APP_VERSION: 'test',
    },
    env: {
      RBAC_ENFORCEMENT: true,
      LANG_ACTIVE: 'en',
    },
  },
}))

import OrderController from '../../../src/controllers/api/OrderController'
import { cancelOrderUseCase, createOrderUseCase } from '../../../src/usecases/order'
import { permissionCheckHelper } from '../../../src/helpers/PermissionCheckHelper'
import { PERMISSION_CODE } from '../../../src/constants/permissions'

function mockResponse(userActive: Record<string, any>) {
  return {
    locals: { userActive },
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  }
}

it('passes authenticated account scope to Cancel regardless of body scope', async () => {
  const res = mockResponse({
    id: 'account', RoleId: 'role', roleName: 'Test Role', CustomerId: 'trusted-customer',
  })
  await new OrderController().handleCancel({ params: { id: '123' }, body: { customerId: null } } as any, res as any)
  expect(cancelOrderUseCase.execute).toHaveBeenCalledWith({
    orderId: '123', roleId: 'role', userId: 'account', actorRole: 'Test Role', customerId: 'trusted-customer',
  })
})

describe('OrderController create order project context', () => {
  const controller = new OrderController()
  const projectId = '01942b3a-0000-7def-8abc-projectidxx'

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(permissionCheckHelper.hasAll).mockResolvedValue(true)
    vi.mocked(createOrderUseCase.execute).mockResolvedValue({
      orders: [{ id: 1, orderCode: 'CODEZERO/2026/05/000001' }],
    })
  })

  it('should allow internal users to create order using ProjectId from request body', async () => {
    const body = { ProjectId: projectId, items: [] }
    const res = mockResponse({
      id: 'internal-account-id',
      CustomerId: null,
      RoleId: 'internal-role-id',
      roleName: 'Sales Admin',
      activeProjectId: null,
    })

    await controller.handleCreate({ body } as any, res as any)

    expect(createOrderUseCase.execute).toHaveBeenCalledWith({
      projectId,
      CreatedByAccountId: 'internal-account-id',
      actorRole: 'Sales Admin',
      data: body,
      autoApproveCustomerApproval: true,
    })
    expect(permissionCheckHelper.hasAll).toHaveBeenCalledWith(
      'internal-role-id',
      [PERMISSION_CODE.ORDER.ORDER.CREATE_ANY],
    )
    expect(res.status).toHaveBeenCalledWith(201)
  })

  it('should reject internal users when ProjectId is missing', async () => {
    const res = mockResponse({
      id: 'internal-account-id',
      CustomerId: null,
      RoleId: 'internal-role-id',
      roleName: 'Sales Admin',
      activeProjectId: null,
    })

    await expect(
      controller.handleCreate({ body: { items: [] } } as any, res as any),
    ).rejects.toMatchObject({ num: 400 })

    expect(createOrderUseCase.execute).not.toHaveBeenCalled()
  })

  it('should reject internal users without create_any permission', async () => {
    vi.mocked(permissionCheckHelper.hasAll).mockResolvedValue(false)
    const res = mockResponse({
      id: 'internal-account-id',
      CustomerId: null,
      RoleId: 'internal-role-id',
      roleName: 'Sales Admin',
      activeProjectId: null,
    })

    await expect(
      controller.handleCreate({ body: { ProjectId: projectId, items: [] } } as any, res as any),
    ).rejects.toMatchObject({ num: 403 })

    expect(createOrderUseCase.execute).not.toHaveBeenCalled()
  })

  it('should use active project for customer users', async () => {
    const body = { items: [] }
    const res = mockResponse({
      id: 'customer-account-id',
      CustomerId: 'customer-id',
      roleName: 'Customer Creator',
      activeProjectId: projectId,
    })

    await controller.handleCreate({ body } as any, res as any)

    expect(createOrderUseCase.execute).toHaveBeenCalledWith({
      projectId,
      CreatedByAccountId: 'customer-account-id',
      actorRole: 'Customer Creator',
      data: body,
      autoApproveCustomerApproval: false,
    })
  })

  it('should reject customer users when body ProjectId does not match active project', async () => {
    const res = mockResponse({
      id: 'customer-account-id',
      CustomerId: 'customer-id',
      roleName: 'Customer Creator',
      activeProjectId: projectId,
    })

    await expect(
      controller.handleCreate({
        body: {
          ProjectId: '01942b3a-9999-7def-8abc-projectidyy',
          items: [],
        },
      } as any, res as any),
    ).rejects.toMatchObject({ num: 403 })

    expect(createOrderUseCase.execute).not.toHaveBeenCalled()
  })
})
