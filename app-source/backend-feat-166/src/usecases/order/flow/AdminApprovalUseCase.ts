/**
 * AdminApprovalUseCase - Approve/Reject order by Admin
 */
import { validate, validateAllOrThrow } from '../../../helpers/ZodHelper'
import { ApprovalActionSchema, ApprovalActionDto, OrderIdSchema } from '../../../schemas/OrderSchema'
import { BC_INTEGRATION_OUTBOX, ORDER } from '../../../constants/AppConstants'
import { PERMISSION_CODE } from '../../../constants/permissions'
import { transitionOrderStatusUseCase } from './TransitionOrderStatusUseCase'
import { notifyOrderEventUseCase } from '../../notification'
import { ensureOrderItemsHaveItemUseCase } from './EnsureOrderItemsHaveItemUseCase'
import { Transaction } from 'sequelize'
import { fireAndForget } from '../../../helpers/SafeExecute'
import { ORDER_EMAIL_EVENT, sendOrderEmailEventUseCase } from '../../orderEmail'
import { ensureOrderBcSoStagingOutbox } from '../helpers/OrderBcSoStagingOutboxHelper'
import { permissionCheckHelper } from '../../../helpers/PermissionCheckHelper'
import {
    accessDenied,
    badRequest,
    badRequestWithDetails,
    entityNotFound,
    serviceUnavailableWithDetails,
} from '../../../helpers/ErrorHelper'
import { isExternalAccount } from '../../../helpers/AuthContextHelper'
import { assertNoProcessingBcSoStaging } from '../helpers/OrderBcSoStagingProcessingGuardHelper'
import { BcIntegrationError } from '../../../helpers/bc/BcIntegrationError'
import { OrderBsoAvailabilityCheckError } from '../helpers/OrderBsoAvailabilityHelper'
import { planOrderBsoConfirmAllocation } from '../helpers/OrderBsoConfirmAllocationPlanner'
import { assertProjectBsoOrderable } from '../helpers/OrderValidationHelper'
import {
    assertBcBsoStatusOrderable,
    OrderBsoStatusCheckError,
} from '../helpers/OrderBsoStatusCheckHelper'
import type {
    OrderBsoConfirmAllocationResult,
    OrderBsoConfirmAllocationSuccess,
} from '../helpers/OrderBsoConfirmAllocationPlanner'

const ORDER_BSO_QUANTITY_INSUFFICIENT = 'ORDER_BSO_QUANTITY_INSUFFICIENT'
const ORDER_BSO_AVAILABILITY_CHECK_FAILED = 'ORDER_BSO_AVAILABILITY_CHECK_FAILED'
const ORDER_BSO_STATUS_CHECK_FAILED = 'ORDER_BSO_STATUS_CHECK_FAILED'

interface AdminApprovalParams {
    orderId: string | number
    roleId: string
    userId: string
    actorRole: string
    activeProjectId?: string
    customerId?: string | null
    data: unknown
}

class AdminApprovalUseCase {
    /**
     * Dispatch a schema-validated admin decision. Approval runs read-only BC
     * prechecks before opening the write transaction; rejection retains its existing flow.
     */
    async execute(params: AdminApprovalParams) {
        const { roleId, userId, actorRole, activeProjectId, customerId, data } = params

        const { orderId } = validate(OrderIdSchema, { orderId: params.orderId })
        const dto = validateAllOrThrow<ApprovalActionDto>(ApprovalActionSchema, data)

        if (dto.action === 'approve') {
            return this.enqueueBcConfirmProcessing({
                orderId,
                roleId,
                userId,
                actorRole,
                activeProjectId,
                customerId,
                note: dto.note || null,
            })
        }

        const { sequelize } = DB_PRIMARY

        const result = await sequelize.transaction(async (transaction: Transaction) => {
            await assertNoProcessingBcSoStaging({
                orderId,
                transaction,
            })

            const transitionResult = await transitionOrderStatusUseCase.execute({
                orderId,
                roleId,
                actionByAccountId: userId,
                actorRole,
                expectedStatus: ORDER.STATUS.ORDER_SENT,
                nextStatus: ORDER.STATUS.ORDER_REJECTED_BY_ADMIN,
                note: dto.note,
                updateFields: { rejectNote: dto.note || null },
                activeProjectId,
                customerId,
                requiredPermissionCodes: PERMISSION_CODE.ORDER.ORDER.APPROVE_ADMIN,
                transaction,
            })

            return transitionResult
        })

        await notifyOrderEventUseCase.execute({
            type: 'ORDER_REJECTED_BY_ADMIN',
            orderId: result.id,
            orderCode: result.orderCode,
            projectId: result.ProjectId,
            creatorUserId: result.CreatedByAccountId,
            note: dto.note,
        })

        // Send rejection email to creator + customer approvers asynchronously.
        fireAndForget('Email:OrderRejectedByAdmin', async () => {
            await sendOrderEmailEventUseCase.execute({
                eventType: ORDER_EMAIL_EVENT.ORDER_REJECTED_BY_ADMIN,
                orderId: result.id,
            })
        })

        return result
    }

    /**
     * Admin confirm starts BC processing but keeps the local order in order_sent.
     * Worker finalizes order_confirmed after BC staging and process function succeed.
     * Mapping/quantity failures are mutually exclusive and stop before Item/outbox
     * creation. Live BSO header-status checks still precede line mapping checks.
     */
    private async enqueueBcConfirmProcessing(params: {
        orderId: number
        roleId: string
        userId: string
        actorRole: string
        activeProjectId?: string
        customerId?: string | null
        note?: string | null
    }) {
        const hasAccess = await permissionCheckHelper.hasAll(params.roleId, [
            PERMISSION_CODE.ORDER.ORDER.APPROVE_ADMIN,
        ])
        if (!hasAccess) {
            throw accessDenied('AccessDenied')
        }

        const { sequelize, Order, Project } = DB_PRIMARY
        // Fast local checks run before the BC availability call so invalid
        // requests do not perform external IO or open a long write transaction.
        const precheckOrder = await Order.findByPk(params.orderId, {
            attributes: ['id', 'status', 'ProjectId', 'bcBlanketOrderNo'],
            include: [
                {
                    model: Project,
                    as: 'Project',
                    attributes: ['id', 'bsoStatus'],
                },
            ],
        })

        if (!precheckOrder) {
            throw entityNotFound('Order')
        }

        if (isExternalAccount({ CustomerId: params.customerId })) {
            if (!params.activeProjectId || precheckOrder.ProjectId !== params.activeProjectId) {
                throw accessDenied('AccessDenied')
            }
        }

        if (precheckOrder.status !== ORDER.STATUS.ORDER_SENT) {
            throw badRequest('OrderStatusInvalid')
        }

        if (!precheckOrder.bcBlanketOrderNo) {
            throw badRequest('OrderProjectBsoRequired')
        }

        if (!precheckOrder.Project) {
            throw entityNotFound('Project')
        }

        assertProjectBsoOrderable(precheckOrder.Project.bsoStatus)

        // Re-check BC status before quantity allocation because local sync can be stale.
        try {
            await assertBcBsoStatusOrderable({
                blanketOrderNo: precheckOrder.bcBlanketOrderNo,
            })
        } catch (error) {
            if (error instanceof OrderBsoStatusCheckError || error instanceof BcIntegrationError) {
                throw serviceUnavailableWithDetails(
                    'OrderBsoStatusCheckFailed',
                    ORDER_BSO_STATUS_CHECK_FAILED,
                    { retryable: true }
                )
            }

            throw error
        }

        let allocation: OrderBsoConfirmAllocationResult
        try {
            allocation = await planOrderBsoConfirmAllocation({
                orderId: params.orderId,
            })
        } catch (error) {
            // BC availability check happens before outbox creation. If the
            // upstream check fails, return a controlled retryable response and
            // keep the order untouched instead of leaking a raw BC/internal error.
            if (error instanceof OrderBsoAvailabilityCheckError || error instanceof BcIntegrationError) {
                throw serviceUnavailableWithDetails(
                    'OrderBsoAvailabilityCheckFailed',
                    ORDER_BSO_AVAILABILITY_CHECK_FAILED,
                    { retryable: true }
                )
            }

            throw error
        }
        if (!allocation.ok) {
            // The details shape distinguishes missing mapping from a measured shortage.
            // Do not translate unmapped items into zero availability or create an outbox.
            if ('unmappedItems' in allocation.details) {
                throw badRequestWithDetails(
                    'OrderBsoLineMappingRequired',
                    ORDER.BSO_CONFIRM.LINE_MAPPING_REQUIRED_CODE,
                    allocation.details
                )
            }
            throw badRequestWithDetails(
                'OrderBsoQuantityInsufficient',
                ORDER_BSO_QUANTITY_INSUFFICIENT,
                allocation.details
            )
        }
        const allocationSuccess: OrderBsoConfirmAllocationSuccess = allocation

        return sequelize.transaction(async (transaction: Transaction) => {
            // Re-check the mutable order state under lock before creating the
            // outbox because another admin/session could act after precheck.
            const order = await Order.findByPk(params.orderId, {
                attributes: ['id', 'orderCode', 'status', 'ProjectId', 'CreatedByAccountId'],
                include: [
                    {
                        model: Project,
                        as: 'Project',
                        attributes: ['id', 'bsoStatus'],
                    },
                ],
                transaction,
                lock: transaction.LOCK.UPDATE,
            })

            if (!order) {
                throw entityNotFound('Order')
            }

            if (isExternalAccount({ CustomerId: params.customerId })) {
                if (!params.activeProjectId || order.ProjectId !== params.activeProjectId) {
                    throw accessDenied('AccessDenied')
                }
            }

            if (order.status !== ORDER.STATUS.ORDER_SENT) {
                throw badRequest('OrderStatusInvalid')
            }

            if (!order.Project) {
                throw entityNotFound('Project')
            }

            assertProjectBsoOrderable(order.Project.bsoStatus)

            await ensureOrderItemsHaveItemUseCase.execute({
                orderId: order.id,
                transaction,
            })

            const outbox = await ensureOrderBcSoStagingOutbox({
                orderId: order.id,
                transaction,
                allocatedEntries: allocationSuccess.entries,
                confirmContext: {
                    actionByAccountId: params.userId,
                    actorRole: params.actorRole,
                    note: params.note || null,
                },
            })

            if (outbox.skipped) {
                throw badRequest('OrderProjectBsoRequired')
            }

            // Email is intentionally held for this MVP. Worker will only update
            // status/log after BC success; approval email can be reintroduced later.
            return {
                id: order.id,
                orderCode: order.orderCode,
                status: order.status,
                ProjectId: order.ProjectId,
                CreatedByAccountId: order.CreatedByAccountId,
                bcSoStagingStatus: outbox.enqueued
                    ? BC_INTEGRATION_OUTBOX.STATUS.PENDING
                    : BC_INTEGRATION_OUTBOX.STATUS.SUCCESS,
                isBcProcessing: outbox.enqueued,
                statusUrl: `/v1/orders/${order.id}/bc-so-staging/status`,
            }
        })
    }
}

export const adminApprovalUseCase = new AdminApprovalUseCase()
