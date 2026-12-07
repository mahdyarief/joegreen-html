import { QueryTypes } from 'sequelize'
import config from '../../../config/AllConfig'
import {
    ORDER,
    ORDER_REPLACEMENT_CLAIM,
    OrderReplacementClaimReasonCodeType,
} from '../../../constants/AppConstants'
import { formatBusinessDateEnSg } from '../../../helpers/TimeHelper'
import type {
    OrderEmailWhatChangedData,
    OrderEmailWhatChangedRow,
    OrderWorkflowEmailData,
    ReplacementClaimEmailItemRow,
} from '../../../helpers/email/templates/order'
import { OrderChangeLogSummaryJson } from '../../../types/OrderChangeLog'
import {
    ORDER_EMAIL_EVENT,
    OrderEmailContext,
    OrderEmailEventType,
} from '../types'
import { orderEmailRecipientResolver } from './OrderEmailRecipientResolver'
import { orderEmailTemplateResolver } from './OrderEmailTemplateResolver'

type LoadedOrderEmailContextRow = {
    orderId: number
    orderCode: string
    projectId: string
    customerPo: string | null
    rejectNote: string | null
    companyName: string
    projectName: string
    projectCode: string
    createdAt: Date
    deliveryStartDate: Date
    deliveryEndDate: Date
    fulfillmentMethod: string
    truckSize: string | null
    truckMaxLoadTon: string | number | null
    totalWeightKg: string | number
    customerCreatorId: string
    customerCreatorName: string
    customerCreatorEmail: string | null
}

type LoadedReplacementClaimEmailContextRow = {
    replacementClaimId: string
    replacementClaimCode: string | null
    replacementClaimType: string
    replacementClaimCreatedAt: Date
    orderId: number
    orderCode: string
    projectId: string
    customerPo: string | null
    companyName: string
    projectName: string
    projectCode: string
    customerCreatorId: string
    customerCreatorName: string
    customerCreatorEmail: string | null
}

type LoadedReplacementClaimItemRow = {
    itemName: string
    productCode: string
    claimQty: string | number
    approvedQty: string | number
    reasonCode: OrderReplacementClaimReasonCodeType | null
}

type ReplacementClaimEmailContext = OrderEmailContext & {
    replacementClaimId: string
    replacementClaimCode: string | null
    replacementClaimType: string
    replacementClaimRequestDate: string
    replacementClaimItems: ReplacementClaimEmailItemRow[]
}

const ORDER_LIST_AND_TRACKING_PATH = '/orders/order-list-and-tracking'
const PROJECT_ORDER_HISTORY_PATH = '/projects/order-history'
const PANEL_ITEMS_UPDATED_MESSAGE = 'Items have been updated (quantity and/or specifications).'
const ACCESSORY_ITEMS_UPDATED_MESSAGE = 'Accessories have been updated.'

/**
 * Builds order-domain email payloads from persisted order/replacement-claim
 * data or deterministic dummy preview data.
 *
 * Responsibilities:
 * - load the minimum domain context needed by templates
 * - normalize display strings for dates, weight, and truck capacity
 * - produce generic summary rows consumed by `order-event.ejs`
 */
export class OrderEmailPayloadBuilder {
    /**
     * Resolve the public frontend URL used by CTA links.
     */
    private getFrontendBaseUrl() {
        return (config.env.FE_BASE_URL || '').replace(/\/$/, '')
    }

    /**
     * Resolve the public backend asset URL used by email images/icons.
     */
    private getAssetBaseUrl() {
        return (config.env.API_URL || config.env.FE_BASE_URL || '').replace(/\/$/, '')
    }

    /**
     * Resolve the target frontend path based on the email audience.
     *
     * Admin review emails should point to the internal order list page, while
     * customer-facing emails should point to project order history.
     */
    private getButtonPath(eventType: OrderEmailEventType) {
        switch (eventType) {
            case ORDER_EMAIL_EVENT.ORDER_APPROVED_ADMIN:
            case ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER:
            case ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER:
                return ORDER_LIST_AND_TRACKING_PATH
            case ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_UNDER_REVIEW:
                return PROJECT_ORDER_HISTORY_PATH
            default:
                return PROJECT_ORDER_HISTORY_PATH
        }
    }

    /**
     * Build the CTA URL using the audience-specific frontend path.
     *
     * Appends `?pid={projectId}` so the frontend can auto-switch the
     * active project context when the recipient's current project
     * differs from the order's project (PL-171).
     *
     * @param eventType - Determines the audience-specific path segment.
     * @param orderId   - Numeric order ID used in the URL path.
     * @param projectId - Project UUID appended as `pid` query param.
     */
    private getButtonUrl(eventType: OrderEmailEventType, orderId: number, projectId: string) {
        const baseUrl = this.getFrontendBaseUrl()
        const path = this.getButtonPath(eventType)
        return baseUrl ? `${baseUrl}${path}/${orderId}?pid=${projectId}` : ''
    }

    /**
     * Format total weight for email display.
     */
    private formatWeight(value: string | number) {
        const numericValue = Number(value || 0)
        return `${numericValue.toLocaleString('en-SG', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })} KG`
    }

    /**
     * Keep truck capacity formatting centralized even though the current value
     * is already prebuilt in the email context.
     */
    private formatTruckCapacity(context: Pick<OrderEmailContext, 'truckCapacity'>) {
        return context.truckCapacity
    }

    /**
     * Convert enum-like truck size values into title case for email display.
     */
    private toDisplayTruckSize(size: string | null) {
        if (!size) return null
        const lower = size.toLowerCase()
        return lower.charAt(0).toUpperCase() + lower.slice(1)
    }

    /**
     * Convert replacement claim type enum values into email-friendly labels.
     */
    private toDisplayReplacementClaimType(type: string) {
        switch (type) {
            case ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT:
                return 'Credit'
            case ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT:
                return 'Physical Replacement'
            default:
                return type
        }
    }

    /**
     * Format nullable email values consistently.
     */
    private displayValue(value: string | number | null | undefined) {
        if (value === null || value === undefined) return '-'
        const text = String(value).trim()
        return text || '-'
    }

    /**
     * Convert a raw DB row into the normalized email context contract.
     */
    private buildContext(row: LoadedOrderEmailContextRow): OrderEmailContext {
        const isSelfCollection =
            row.fulfillmentMethod === ORDER.FULFILLMENT_METHOD.SELF_COLLECTION
        const truckSize = this.toDisplayTruckSize(row.truckSize)
        const truckMaxLoadTon = row.truckMaxLoadTon == null ? null : Number(row.truckMaxLoadTon)

        return {
            orderId: row.orderId,
            orderCode: row.orderCode,
            projectId: row.projectId,
            customerPo: row.customerPo,
            rejectNote: row.rejectNote,
            companyName: row.companyName,
            projectName: row.projectName,
            projectCode: row.projectCode,
            orderDate: formatBusinessDateEnSg(row.createdAt),
            truckCapacity: isSelfCollection
                ? 'Self Collection'
                : truckSize && truckMaxLoadTon !== null
                    ? `${truckSize} (${truckMaxLoadTon} ton)`
                    : truckMaxLoadTon !== null
                        ? `${truckMaxLoadTon} ton`
                        : '-',
            totalWeight: this.formatWeight(row.totalWeightKg),
            deliveryDatePlan: `${formatBusinessDateEnSg(row.deliveryStartDate)} - ${formatBusinessDateEnSg(row.deliveryEndDate)}`,
            customerCreatorId: row.customerCreatorId,
            customerCreatorName: row.customerCreatorName,
            customerCreatorEmail: row.customerCreatorEmail,
        }
    }

    /**
     * Resolve customer approver names for the admin-review email fallback path.
     *
     * Normal flow should use the concrete actor approver name via `actorAccountId`.
     * This list-based fallback is kept only as a defensive fallback for callers
     * that do not pass the actor id.
     */
    private async getCustomerApproverNames(projectId: string) {
        const recipients = await orderEmailRecipientResolver.resolveCustomerApprovers(projectId)
        return recipients.map((recipient) => recipient.fullName).filter(Boolean).join(', ') || '-'
    }

    /**
     * Resolve a single account full name for actor-specific email copy.
     */
    private async getActorAccountName(accountId: string) {
        const { Account } = DB_PRIMARY

        const account = await Account.findByPk(accountId, {
            attributes: ['fullName'],
        })

        return account?.fullName || '-'
    }

    /**
     * Load the minimum persisted order data required by email templates.
     *
     * Query stays intentionally lean to avoid pulling full order aggregates.
     */
    async loadOrderContext(orderId: number): Promise<OrderEmailContext> {
        const { sequelize } = DB_PRIMARY

        // Step 1: load order, project, customer, and creator in one query.
        const [row] = await sequelize.query<LoadedOrderEmailContextRow>(
            `
            SELECT
                o.id AS orderId,
                o.orderCode,
                o.ProjectId AS projectId,
                o.customerPoNumber AS customerPo,
                o.rejectNote AS rejectNote,
                c.company AS companyName,
                p.name AS projectName,
                p.code AS projectCode,
                o.createdAt,
                o.deliveryStartDate,
                o.deliveryEndDate,
                o.fulfillmentMethod,
                o.truckSize,
                o.truckMaxLoadTon,
                o.totalWeightKg,
                creator.id AS customerCreatorId,
                creator.fullName AS customerCreatorName,
                creator.email AS customerCreatorEmail
            FROM tb_order o
            INNER JOIN tb_project p ON p.id = o.ProjectId
            INNER JOIN tb_customer c ON c.id = p.CustomerId
            INNER JOIN tb_account creator ON creator.id = o.CreatedByAccountId
            WHERE o.id = :orderId
            LIMIT 1
            `,
            {
                type: QueryTypes.SELECT,
                replacements: { orderId },
            }
        )

        // Step 2: fail fast when the order does not exist.
        if (!row) {
            throw new Error(`Order not found for order email payload: ${orderId}`)
        }

        // Step 3: normalize DB values into the email context contract.
        return this.buildContext(row)
    }

    /**
     * Load the minimum claim/order/project context required by replacement
     * claim emails.
     *
     * This intentionally does not reuse API claim detail use cases because
     * email needs a smaller projection without photos, upload URLs, or
     * permissions.
     */
    async loadReplacementClaimEmailContext(replacementClaimId: string): Promise<ReplacementClaimEmailContext> {
        const { sequelize } = DB_PRIMARY

        const [row] = await sequelize.query<LoadedReplacementClaimEmailContextRow>(
            `
            SELECT
                rc.id AS replacementClaimId,
                rc.code AS replacementClaimCode,
                rc.type AS replacementClaimType,
                rc.createdAt AS replacementClaimCreatedAt,
                o.id AS orderId,
                o.orderCode,
                o.ProjectId AS projectId,
                o.customerPoNumber AS customerPo,
                c.company AS companyName,
                p.name AS projectName,
                p.code AS projectCode,
                creator.id AS customerCreatorId,
                creator.fullName AS customerCreatorName,
                creator.email AS customerCreatorEmail
            FROM tb_order_replacement_claim rc
            INNER JOIN tb_order o ON o.id = rc.OrderId
            INNER JOIN tb_project p ON p.id = o.ProjectId
            INNER JOIN tb_customer c ON c.id = p.CustomerId
            INNER JOIN tb_account creator ON creator.id = o.CreatedByAccountId
            WHERE rc.id = :replacementClaimId
            LIMIT 1
            `,
            {
                type: QueryTypes.SELECT,
                replacements: { replacementClaimId },
            }
        )

        if (!row) {
            throw new Error(`Replacement claim not found for email payload: ${replacementClaimId}`)
        }

        const items = await sequelize.query<LoadedReplacementClaimItemRow>(
            `
            SELECT
                oi.snapProductName AS itemName,
                oi.snapProductCode AS productCode,
                rci.claimQty,
                rci.approvedQty,
                rci.reasonCode
            FROM tb_order_replacement_claim_item rci
            INNER JOIN tb_order_item oi ON oi.id = rci.OrderItemId
            WHERE rci.OrderReplacementClaimId = :replacementClaimId
            ORDER BY rci.displayOrder ASC
            `,
            {
                type: QueryTypes.SELECT,
                replacements: { replacementClaimId },
            }
        )

        return {
            orderId: row.orderId,
            orderCode: row.orderCode,
            projectId: row.projectId,
            customerPo: row.customerPo,
            rejectNote: null,
            companyName: row.companyName,
            projectName: row.projectName,
            projectCode: row.projectCode,
            orderDate: formatBusinessDateEnSg(row.replacementClaimCreatedAt),
            truckCapacity: '-',
            totalWeight: '-',
            deliveryDatePlan: '-',
            customerCreatorId: row.customerCreatorId,
            customerCreatorName: row.customerCreatorName,
            customerCreatorEmail: row.customerCreatorEmail,
            replacementClaimId: row.replacementClaimId,
            replacementClaimCode: row.replacementClaimCode,
            replacementClaimType: this.toDisplayReplacementClaimType(row.replacementClaimType),
            replacementClaimRequestDate: formatBusinessDateEnSg(row.replacementClaimCreatedAt),
            replacementClaimItems: items.map((item: LoadedReplacementClaimItemRow) => ({
                itemName: this.displayValue(item.itemName),
                productCode: this.displayValue(item.productCode),
                quantity: this.displayValue(item.claimQty),
                approvedQuantity: this.displayValue(item.approvedQty),
                claimReason: this.displayValue(
                    item.reasonCode ? ORDER_REPLACEMENT_CLAIM.REASON_LABEL[item.reasonCode] : null
                ),
            })),
        }
    }

    /**
     * Load a single persisted order change summary by its immutable id.
     *
     * The send flow passes this id explicitly so edit emails render the exact
     * change event that triggered them instead of relying on "latest log"
     * behavior.
     */
    async loadOrderChangeLogSummary(orderChangeLogId: number): Promise<OrderChangeLogSummaryJson> {
        const { OrderChangeLog } = DB_PRIMARY

        const changeLog = await OrderChangeLog.findByPk(orderChangeLogId, {
            attributes: ['summaryJson'],
        })

        if (!changeLog) {
            throw new Error(`Order change log not found for email payload: ${orderChangeLogId}`)
        }

        return changeLog.summaryJson
    }

    /**
     * Map persisted order change summaries into a template-friendly email
     * payload contract without leaking internal log schema details to EJS.
     */
    private buildWhatChangedData(summary: OrderChangeLogSummaryJson): OrderEmailWhatChangedData | undefined {
        // Step 1: flatten persisted order-information diff rows into email-safe strings.
        const orderInformationChanges: OrderEmailWhatChangedRow[] = summary.orderInformationChanges.map((change) => ({
            label: change.label,
            before: this.displayValue(change.before),
            after: this.displayValue(change.after),
        }))

        // Step 2: translate item-change flags into simple content blocks used by the email.
        const panelItemsMessage = summary.panelItemsChanged
            ? PANEL_ITEMS_UPDATED_MESSAGE
            : undefined
        const accessoryItemsMessage = summary.accessoryItemsChanged
            ? ACCESSORY_ITEMS_UPDATED_MESSAGE
            : undefined

        if (
            orderInformationChanges.length === 0
            && !panelItemsMessage
            && !accessoryItemsMessage
        ) {
            return undefined
        }

        // Step 3: return the optional section payload only when something should be shown.
        return {
            orderInformationChanges,
            panelItemsMessage,
            accessoryItemsMessage,
        }
    }

    /**
     * Build the final template payload for a real order event.
     *
     * @param eventType Order email event identifier.
     * @param context Normalized order email context.
     * @param options Optional overrides used by preview or specialized callers.
     */
    async build(
        eventType: OrderEmailEventType,
        context: OrderEmailContext,
        options?: {
            customerApproverNames?: string
            actorAccountId?: string
            orderChangeLogId?: number
        }
    ): Promise<OrderWorkflowEmailData> {
        const { templateKey, copy } = orderEmailTemplateResolver.resolve(eventType)

        if (
            eventType === ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_UNDER_REVIEW
            || eventType === ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER
            || eventType === ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER
        ) {
            const claimContext = context as ReplacementClaimEmailContext
            const replacementClaimItems = eventType === ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_UNDER_REVIEW
                ? claimContext.replacementClaimItems.map((item) => ({
                    itemName: item.itemName,
                    productCode: item.productCode,
                    quantity: item.quantity,
                    claimReason: item.claimReason,
                }))
                : claimContext.replacementClaimItems

            return {
                assetBaseUrl: this.getAssetBaseUrl(),
                ...copy,
                rows: [
                    { label: 'Replacement ID', value: claimContext.replacementClaimCode || '-' },
                    { label: 'Order ID', value: claimContext.orderCode },
                    { label: 'Customer PO', value: claimContext.customerPo || '-' },
                    { label: 'Company Name', value: claimContext.companyName },
                    { label: 'Project Name', value: claimContext.projectName },
                    { label: 'Project Code', value: claimContext.projectCode },
                    { label: 'Replacement Type', value: claimContext.replacementClaimType },
                    { label: 'Replacement Request Date', value: claimContext.replacementClaimRequestDate },
                ],
                replacementClaimItems,
                buttonUrl: this.getButtonUrl(eventType, claimContext.orderId, claimContext.projectId),
            }
        }

        // Step 1: compute the summary row label variant required by the UI.
        const orderIdentityLabel = 'Order Code'

        // Step 2: build the shared order summary rows.
        const rows: OrderWorkflowEmailData['rows'] = [
            { label: orderIdentityLabel, value: context.orderCode },
            { label: 'Customer PO', value: context.customerPo || '-' },
            { label: 'Company Name', value: context.companyName },
            { label: 'Project Name', value: context.projectName },
            { label: 'Project Code', value: context.projectCode },
            { label: 'Order Date', value: context.orderDate },
            { label: 'Truck Capacity', value: this.formatTruckCapacity(context) },
            { label: 'Total Weight', value: context.totalWeight },
        ]

        // Step 3: append actor rows only for the admin review email variant.
        if (templateKey === 'orderApprovedAdmin') {
            const customerApproverDisplayName = options?.customerApproverNames
                || (options?.actorAccountId
                    ? await this.getActorAccountName(options.actorAccountId)
                    : await this.getCustomerApproverNames(context.projectId))

            rows.push(
                { label: 'Customer Creator', value: context.customerCreatorName },
                {
                    label: 'Customer Approver',
                    value: customerApproverDisplayName,
                }
            )
        }

        if (
            eventType === ORDER_EMAIL_EVENT.ORDER_REJECTED_BY_CUSTOMER
            || eventType === ORDER_EMAIL_EVENT.ORDER_REJECTED_BY_ADMIN
        ) {
            rows.push({
                label: 'Reject Reason',
                value: context.rejectNote || '-',
            })
        }

        // Step 4: attach persisted "what changed" content only for the PL-163 edit events.
        const whatChanged = (
            eventType === ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_ADMIN
            || eventType === ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_PROJECT_EDITOR
        ) && options?.orderChangeLogId
            ? this.buildWhatChangedData(
                await this.loadOrderChangeLogSummary(options.orderChangeLogId)
            )
            : undefined

        // Step 4: merge copy config, rows, and CTA data into the final payload.
        return {
            assetBaseUrl: this.getAssetBaseUrl(),
            ...copy,
            rows,
            whatChanged,
            buttonUrl: this.getButtonUrl(eventType, context.orderId, context.projectId),
        }
    }

    /**
     * Build a deterministic dummy payload for template preview.
     *
     * Preview mode must not hit the database.
     */
    async buildPreview(
        eventType: OrderEmailEventType
    ): Promise<OrderWorkflowEmailData> {
        if (
            eventType === ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_UNDER_REVIEW
            || eventType === ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER
            || eventType === ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER
        ) {
            const isPhysicalReminder =
                eventType === ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER
            const isApprovedReminder =
                eventType === ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER
                || isPhysicalReminder
            const dummyClaimContext: ReplacementClaimEmailContext = {
                orderId: 1,
                orderCode: 'ABCDEFGHIJKLMNO/2026/05/000001',
                projectId: 'project-preview',
                customerPo: 'PO-001',
                rejectNote: null,
                companyName: 'GUO SHENG CONSTRUCTION PTE LTD',
                projectName: '16 LOYANG DRIVE',
                projectCode: 'ABCDEFGHIJKLMNO',
                orderDate: '30 May 2025',
                truckCapacity: '-',
                totalWeight: '-',
                deliveryDatePlan: '-',
                customerCreatorId: 'creator-preview',
                customerCreatorName: 'James W',
                customerCreatorEmail: 'creator@example.com',
                replacementClaimId: 'claim-preview',
                replacementClaimCode: isApprovedReminder
                    ? 'RPLC-ABCDEFGHIJKLMNO/2026/05/000004-2'
                    : null,
                replacementClaimType: isPhysicalReminder
                    ? 'Physical Replacement'
                    : 'Credit',
                replacementClaimRequestDate: '30 May 2025',
                replacementClaimItems: [
                    {
                        itemName: '75mm T Shape Hollow Panel With Extra Long Product Name For Email Wrapping Layout Verification',
                        productCode: 'PC0750006002700N00-LONG-CODE-WRAP-CHECK-20260519',
                        quantity: '5',
                        approvedQuantity: isApprovedReminder ? '2' : undefined,
                        claimReason: ORDER_REPLACEMENT_CLAIM.REASON_LABEL.CHIPPED_EDGES,
                    },
                    {
                        itemName: '90mm Hollow Panel',
                        productCode: 'PC0900006002700N00',
                        quantity: '2',
                        approvedQuantity: isApprovedReminder ? '2' : undefined,
                        claimReason: ORDER_REPLACEMENT_CLAIM.REASON_LABEL.SURFACE_FLATNESS,
                    },
                ],
            }

            return this.build(eventType, dummyClaimContext)
        }

        const dummyContext: OrderEmailContext = {
            orderId: 1,
            orderCode: 'ABCDEFGHIJKLMNO/2026/05/000001',
            projectId: 'project-preview',
            customerPo: 'PO-001',
            rejectNote: 'Please revise the order quantity and delivery details.',
            companyName: 'GUO SHENG CONSTRUCTION PTE LTD',
            projectName: '16 LOYANG DRIVE',
            projectCode: 'ABCDEFGHIJKLMNO',
            orderDate: '26 May 2025',
            truckCapacity: 'Standard (30 ton)',
            totalWeight: '34,000.50 KG',
            deliveryDatePlan: '28 May 2025 - 30 May 2025',
            customerCreatorId: 'creator-preview',
            customerCreatorName: 'James W',
            customerCreatorEmail: 'creator@example.com',
        }

        if (
            eventType === ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_ADMIN
            || eventType === ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_PROJECT_EDITOR
        ) {
            return {
                assetBaseUrl: this.getAssetBaseUrl(),
                ...orderEmailTemplateResolver.resolve(eventType).copy,
                rows: [
                    { label: 'Order Code', value: dummyContext.orderCode },
                    { label: 'Customer PO', value: dummyContext.customerPo || '-' },
                    { label: 'Company Name', value: dummyContext.companyName },
                    { label: 'Project Name', value: dummyContext.projectName },
                    { label: 'Project Code', value: dummyContext.projectCode },
                    { label: 'Order Date', value: dummyContext.orderDate },
                    { label: 'Truck Capacity', value: this.formatTruckCapacity(dummyContext) },
                    { label: 'Total Weight', value: dummyContext.totalWeight },
                ],
                whatChanged: {
                    orderInformationChanges: [
                        {
                            label: 'Truck Capacity',
                            before: 'Standard (30 ton)',
                            after: 'Medium (40 ton)',
                        },
                        {
                            label: 'Shipping Other Details',
                            before: 'Existing access note: use the north-side unloading point and coordinate arrival with the site supervisor before entering the loading zone.',
                            after: 'Updated access note: use the temporary east-side unloading point, contact the site supervisor 30 minutes before arrival, and follow the revised crane positioning instruction during unloading.',
                        },
                    ],
                    panelItemsMessage: PANEL_ITEMS_UPDATED_MESSAGE,
                    accessoryItemsMessage: 'Accessories have been updated, including revised quantity allocation and supporting installation notes for the site coordination team.',
                },
                buttonUrl: this.getButtonUrl(eventType, dummyContext.orderId, dummyContext.projectId),
            }
        }

        // Provide stable preview-only actor data for the admin email variant.
        return this.build(eventType, dummyContext, {
            customerApproverNames: 'Khine Thant',
        })
    }
}

export const orderEmailPayloadBuilder = new OrderEmailPayloadBuilder()
