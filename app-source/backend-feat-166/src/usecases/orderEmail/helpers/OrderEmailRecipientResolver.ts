import { QueryTypes } from 'sequelize'
import { STATUS } from '../../../constants/AppConstants'
import { PERMISSION_CODE } from '../../../constants/permissions'
import {
    ORDER_EMAIL_EVENT,
    OrderEmailContext,
    OrderEmailEventType,
    OrderEmailRecipient,
} from '../types'

/**
 * Resolves order email recipients using a small set of query strategies:
 * creator relation, project-scoped permission, and global permission.
 */
export class OrderEmailRecipientResolver {
    /**
     * Normalize recipient emails and remove duplicates.
     *
     * Deduplication is done by final email address because different account
     * sources may converge to the same recipient in mixed-recipient events.
     */
    private normalizeRecipients(recipients: Array<OrderEmailRecipient | null | undefined>) {
        const deduped = new Map<string, OrderEmailRecipient>()

        for (const recipient of recipients) {
            if (!recipient?.email) continue
            const normalizedEmail = recipient.email.trim().toLowerCase()
            if (!normalizedEmail) continue

            deduped.set(normalizedEmail, {
                ...recipient,
                email: normalizedEmail,
            })
        }

        return Array.from(deduped.values())
    }

    /**
     * Resolve active project members whose role grants a specific permission.
     *
     * Query is intentionally narrow: only the columns needed for email sending
     * are selected.
     */
    private async resolveProjectRecipientsByPermission(projectId: string, permissionCode: string) {
        const { sequelize } = DB_PRIMARY

        const rows = await sequelize.query<OrderEmailRecipient>(
            `
            SELECT DISTINCT a.id, a.email, a.fullName
            FROM tb_project_account pa
            INNER JOIN tb_account a ON a.id = pa.AccountId
            INNER JOIN tb_role_permission rp ON rp.RoleId = a.RoleId
            INNER JOIN tb_permission p ON p.id = rp.PermissionId
            WHERE pa.ProjectId = :projectId
              AND a.status = :activeStatus
              AND a.deletedAt IS NULL
              AND a.email IS NOT NULL
              AND a.email <> ''
              AND p.code = :permissionCode
            `,
            {
                type: QueryTypes.SELECT,
                replacements: {
                    projectId,
                    activeStatus: STATUS.ACTIVE,
                    permissionCode,
                },
            }
        )

        return this.normalizeRecipients(rows)
    }

    /**
     * Resolve active global accounts whose role grants a specific permission.
     */
    private async resolveGlobalRecipientsByPermission(
        permissionCode: string,
        options: { internalOnly?: boolean } = {}
    ) {
        const { sequelize } = DB_PRIMARY

        const rows = await sequelize.query<OrderEmailRecipient>(
            `
            SELECT DISTINCT a.id, a.email, a.fullName
            FROM tb_account a
            INNER JOIN tb_role_permission rp ON rp.RoleId = a.RoleId
            INNER JOIN tb_permission p ON p.id = rp.PermissionId
            WHERE a.status = :activeStatus
              AND a.deletedAt IS NULL
              AND a.email IS NOT NULL
              AND a.email <> ''
              AND p.code = :permissionCode
              ${options.internalOnly ? 'AND a.CustomerId IS NULL' : ''}
            `,
            {
                type: QueryTypes.SELECT,
                replacements: {
                    activeStatus: STATUS.ACTIVE,
                    permissionCode,
                },
            }
        )

        return this.normalizeRecipients(rows)
    }

    /**
     * Resolve the order creator as a single-recipient audience.
     */
    resolveCustomerCreator(context: OrderEmailContext) {
        return this.normalizeRecipients([{
            id: context.customerCreatorId,
            email: context.customerCreatorEmail || '',
            fullName: context.customerCreatorName,
        }])
    }

    /**
     * Resolve all active customer approvers assigned to the order project.
     */
    resolveCustomerApprovers(projectId: string) {
        return this.resolveProjectRecipientsByPermission(
            projectId,
            PERMISSION_CODE.ORDER.ORDER.APPROVE_CUSTOMER
        )
    }

    /**
     * Resolve all active internal reviewers who can perform admin approval.
     */
    resolveAdminApprovers() {
        return this.resolveGlobalRecipientsByPermission(
            PERMISSION_CODE.ORDER.ORDER.APPROVE_ADMIN
        )
    }

    /**
     * Resolve active internal users who can review replacement claims.
     */
    resolveReplacementClaimApprovers() {
        return this.resolveGlobalRecipientsByPermission(
            PERMISSION_CODE.ORDER.REPLACEMENT_CLAIM.APPROVE,
            { internalOnly: true }
        )
    }

    /**
     * Resolve the mixed customer audience used by creator+approver events.
     */
    private async resolveCreatorAndCustomerApprovers(context: OrderEmailContext) {
        const [creator, approvers] = await Promise.all([
            Promise.resolve(this.resolveCustomerCreator(context)),
            this.resolveCustomerApprovers(context.projectId),
        ])

        return this.normalizeRecipients([...creator, ...approvers])
    }

    /**
     * Resolve final recipients for a concrete order email event.
     *
     * For mixed events, results are merged and deduped by email.
     */
    async resolveForEvent(eventType: OrderEmailEventType, context: OrderEmailContext) {
        switch (eventType) {
            case ORDER_EMAIL_EVENT.ORDER_CREATED:
            case ORDER_EMAIL_EVENT.ORDER_UPDATED:
                return this.resolveCustomerApprovers(context.projectId)
            case ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_PROJECT_EDITOR:
            case ORDER_EMAIL_EVENT.ORDER_APPROVED_CREATOR:
            case ORDER_EMAIL_EVENT.ORDER_EDITING_ALLOWED_BY_ADMIN:
            case ORDER_EMAIL_EVENT.ORDER_REJECTED_BY_CUSTOMER:
                return this.resolveCustomerCreator(context)
            case ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_ADMIN:
                return this.resolveCreatorAndCustomerApprovers(context)
            case ORDER_EMAIL_EVENT.ORDER_APPROVED_ADMIN:
                return this.resolveAdminApprovers()
            case ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER:
            case ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER:
                return this.resolveReplacementClaimApprovers()
            case ORDER_EMAIL_EVENT.ORDER_APPROVED_BY_ADMIN_CUSTOMER_COPY:
            case ORDER_EMAIL_EVENT.ORDER_REJECTED_BY_ADMIN:
            case ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_UNDER_REVIEW:
                return this.resolveCreatorAndCustomerApprovers(context)
            default:
                const exhaustiveCheck: never = eventType
                throw new Error(`Unsupported order email event type: ${exhaustiveCheck}`)
        }
    }
}

export const orderEmailRecipientResolver = new OrderEmailRecipientResolver()
