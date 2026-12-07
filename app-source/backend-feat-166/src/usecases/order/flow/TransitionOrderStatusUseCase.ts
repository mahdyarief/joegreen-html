/**
 * TransitionOrderStatusUseCase - DRY status transitions with validation + logging
 */
import { Transaction } from 'sequelize'
import { OrderStatusType, PERMISSION, PermissionCheckModeType } from '../../../constants/AppConstants'
import { isExternalAccount } from '../../../helpers/AuthContextHelper'
import { accessDenied, badRequest, entityNotFound } from '../../../helpers/ErrorHelper'
import { permissionCheckHelper } from '../../../helpers/PermissionCheckHelper'
import { createOrderStatusLogUseCase } from '../../orderStatusLog'

interface TransitionParams {
    orderId: number
    roleId: string
    actionByAccountId: string
    actorRole: string
    expectedStatus: OrderStatusType
    nextStatus: OrderStatusType
    note?: string | null
    activeProjectId?: string
    customerId?: string | null
    updateFields?: Record<string, unknown>
    transaction?: Transaction
    requiredPermissionCodes: string | string[]
    permissionMode?: PermissionCheckModeType
}

class TransitionOrderStatusUseCase {
    /**
     * Transition order status with role/status validation and status log creation.
     * Centralizes shared rules for order status changes.
     * The expected-status write predicate prevents stale reads from overwriting a concurrent cancellation.
     * Callers pass their transaction so status and audit writes commit or roll back together.
     */
    async execute(params: TransitionParams) {
        const {
            orderId,
            roleId,
            actionByAccountId,
            actorRole,
            expectedStatus,
            nextStatus,
            note,
            activeProjectId,
            customerId,
            updateFields,
            transaction,
            requiredPermissionCodes,
            permissionMode = PERMISSION.CHECK_MODE.ALL,
        } = params

        const { Order } = DB_PRIMARY

        // 1. Load order
        const order = await Order.findByPk(orderId, { transaction })
        if (!order) {
            throw entityNotFound('Order')
        }

        // 2. Permission validation
        const permissionCodes = Array.isArray(requiredPermissionCodes)
            ? requiredPermissionCodes
            : [requiredPermissionCodes]

        const hasAccess =
            permissionMode === PERMISSION.CHECK_MODE.ANY
                ? await permissionCheckHelper.hasAny(roleId, permissionCodes)
                : await permissionCheckHelper.hasAll(roleId, permissionCodes)

        if (!hasAccess) {
            throw accessDenied('AccessDenied')
        }

        // 3. External/customer scope validation (active project)
        if (isExternalAccount({ CustomerId: customerId })) {
            if (!activeProjectId || order.ProjectId !== activeProjectId) {
                throw accessDenied('AccessDenied')
            }
        }

        // 4. Status validation
        if (order.status !== expectedStatus) {
            throw badRequest('OrderStatusInvalid')
        }

        // A concurrent cancellation may change the status after the initial read.
        const [updatedCount] = await Order.update(
            {
                status: nextStatus,
                ...(updateFields || {}),
            },
            { where: { id: orderId, status: expectedStatus }, transaction }
        )
        if (updatedCount === 0) {
            throw badRequest('OrderStatusInvalid')
        }

        // 6. Create status log
        await createOrderStatusLogUseCase.execute({
            OrderId: orderId,
            fromStatus: expectedStatus,
            toStatus: nextStatus,
            ActionByAccountId: actionByAccountId,
            actorRole,
            note,
            transaction,
        })

        return {
            id: order.id,
            orderCode: order.orderCode,
            status: nextStatus,
            ProjectId: order.ProjectId,
            CreatedByAccountId: order.CreatedByAccountId,
        }
    }
}

export const transitionOrderStatusUseCase = new TransitionOrderStatusUseCase()
