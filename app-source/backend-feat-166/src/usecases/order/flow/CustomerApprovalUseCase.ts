/**
 * CustomerApprovalUseCase - Approve/Reject order by Customer Approver
 */
import { validate, validateAllOrThrow } from '../../../helpers/ZodHelper'
import { ApprovalActionSchema, ApprovalActionDto, OrderIdSchema } from '../../../schemas/OrderSchema'
import { ORDER } from '../../../constants/AppConstants'
import { PERMISSION_CODE } from '../../../constants/permissions'
import { transitionOrderStatusUseCase } from './TransitionOrderStatusUseCase'
import { notifyOrderEventUseCase } from '../../notification'
import { Transaction } from 'sequelize'
import { fireAndForget } from '../../../helpers/SafeExecute'
import { ORDER_EMAIL_EVENT, sendOrderEmailEventUseCase } from '../../orderEmail'

interface CustomerApprovalParams {
    orderId: string | number
    roleId: string
    userId: string
    actorRole: string
    activeProjectId?: string
    customerId?: string | null
    data: unknown
}

class CustomerApprovalUseCase {
    async execute(params: CustomerApprovalParams) {
        const { roleId, userId, actorRole, activeProjectId, customerId, data } = params

        const { orderId } = validate(OrderIdSchema, { orderId: params.orderId })
        const dto = validateAllOrThrow<ApprovalActionDto>(ApprovalActionSchema, data)

        const nextStatus =
            dto.action === 'approve'
                ? ORDER.STATUS.ORDER_SENT
                : ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER

        const { sequelize } = DB_PRIMARY

        const result = await sequelize.transaction(async (transaction: Transaction) => {
            return transitionOrderStatusUseCase.execute({
                orderId,
                roleId,
                actionByAccountId: userId,
                actorRole,
                expectedStatus: ORDER.STATUS.ORDER_CREATED,
                nextStatus,
                note: dto.note,
                updateFields: nextStatus === ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER
                    ? { rejectNote: dto.note || null }
                    : undefined,
                activeProjectId,
                customerId,
                requiredPermissionCodes: PERMISSION_CODE.ORDER.ORDER.APPROVE_CUSTOMER,
                transaction,
            })
        })

        if (nextStatus === ORDER.STATUS.ORDER_SENT) {
            await notifyOrderEventUseCase.execute({
                type: 'ORDER_SENT',
                orderId: result.id,
                orderCode: result.orderCode,
                projectId: result.ProjectId,
            })

            // Send creator and admin copies asynchronously after customer approval succeeds.
            fireAndForget('Email:OrderApprovedCreator', async () => {
                await sendOrderEmailEventUseCase.execute({
                    eventType: ORDER_EMAIL_EVENT.ORDER_APPROVED_CREATOR,
                    orderId: result.id,
                })
            })
            fireAndForget('Email:OrderApprovedAdmin', async () => {
                await sendOrderEmailEventUseCase.execute({
                    eventType: ORDER_EMAIL_EVENT.ORDER_APPROVED_ADMIN,
                    orderId: result.id,
                    actorAccountId: userId,
                })
            })
        } else if (nextStatus === ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER) {
            await notifyOrderEventUseCase.execute({
                type: 'ORDER_REJECTED_BY_CUSTOMER',
                orderId: result.id,
                orderCode: result.orderCode,
                projectId: result.ProjectId,
                creatorUserId: result.CreatedByAccountId,
                note: dto.note,
            })

            // Send creator rejection email asynchronously without affecting the approval result.
            fireAndForget('Email:OrderRejectedByCustomer', async () => {
                await sendOrderEmailEventUseCase.execute({
                    eventType: ORDER_EMAIL_EVENT.ORDER_REJECTED_BY_CUSTOMER,
                    orderId: result.id,
                })
            })
        }

        return result
    }
}

export const customerApprovalUseCase = new CustomerApprovalUseCase()
