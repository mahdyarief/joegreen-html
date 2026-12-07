import { validate } from '../../helpers/ZodHelper'
import { emailService } from '../../helpers/email/EmailService'
import { SendOrderEmailEventDto, SendOrderEmailEventSchema } from '../../schemas/OrderEmailSchema'
import { orderEmailPayloadBuilder } from './helpers/OrderEmailPayloadBuilder'
import { orderEmailRecipientResolver } from './helpers/OrderEmailRecipientResolver'
import { orderEmailTemplateResolver } from './helpers/OrderEmailTemplateResolver'
import { ORDER_EMAIL_EVENT, OrderEmailSendResult } from './types'

const REPLACEMENT_CLAIM_EMAIL_EVENTS = new Set<string>([
    ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_UNDER_REVIEW,
    ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER,
    ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER,
])

/**
 * Orchestrates end-to-end sending for order-domain email events.
 *
 * This use case intentionally delegates all specialized work to dedicated
 * helpers so it can stay focused on the pipeline:
 * validate -> load context -> resolve recipients -> build payload -> send.
 */
export class SendOrderEmailEventUseCase {
    /**
     * Send one order email event to its resolved audience.
     *
     * Returns a lightweight result object so callers can log or inspect
     * whether sending was performed or skipped.
     */
    async execute(input: unknown): Promise<OrderEmailSendResult> {
        // Step 1: validate event identity and domain reference.
        const { eventType, orderId, actorAccountId, orderChangeLogId, replacementClaimId } = validate<SendOrderEmailEventDto>(
            SendOrderEmailEventSchema,
            input
        )

        // Step 2: load order or replacement-claim context and resolve delivery targets.
        const context = REPLACEMENT_CLAIM_EMAIL_EVENTS.has(eventType)
            ? await orderEmailPayloadBuilder.loadReplacementClaimEmailContext(replacementClaimId as string)
            : await orderEmailPayloadBuilder.loadOrderContext(orderId)
        const recipients = await orderEmailRecipientResolver.resolveForEvent(eventType, context)
        const { templateKey } = orderEmailTemplateResolver.resolve(eventType)

        // Step 3: short-circuit when no valid recipient exists.
        if (recipients.length === 0) {
            return {
                eventType,
                orderId: context.orderId,
                recipientCount: 0,
                templateKey,
                skipped: true,
            }
        }

        // Step 4: build template payload and send to all deduped recipients.
        const payload = await orderEmailPayloadBuilder.build(eventType, context, {
            actorAccountId,
            orderChangeLogId,
        })

        await emailService.sendTemplate(templateKey, {
            to: recipients.map((recipient) => recipient.email),
            data: payload,
        })

        // Step 5: return a send summary for downstream logging/inspection.
        return {
            eventType,
            orderId: context.orderId,
            recipientCount: recipients.length,
            templateKey,
            skipped: false,
        }
    }
}

export const sendOrderEmailEventUseCase = new SendOrderEmailEventUseCase()
