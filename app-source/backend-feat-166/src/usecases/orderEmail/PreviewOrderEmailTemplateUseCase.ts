import { validate } from '../../helpers/ZodHelper'
import { emailService } from '../../helpers/email/EmailService'
import {
    PreviewOrderEmailTemplateDto,
    PreviewOrderEmailTemplateSchema,
} from '../../schemas/OrderEmailSchema'
import { orderEmailPayloadBuilder } from './helpers/OrderEmailPayloadBuilder'
import { orderEmailTemplateResolver } from './helpers/OrderEmailTemplateResolver'
import { OrderEmailPreviewResult } from './types'

/**
 * Renders order email templates using dummy data for browser preview and
 * manual QA, without sending the email.
 */
export class PreviewOrderEmailTemplateUseCase {
    /**
     * Render preview HTML and resolved subject for a single order email event.
     */
    async execute(input: unknown): Promise<OrderEmailPreviewResult> {
        // Step 1: validate requested preview event.
        const { eventType } = validate<PreviewOrderEmailTemplateDto>(
            PreviewOrderEmailTemplateSchema,
            input
        )

        // Step 2: resolve the template and preview payload.
        const { templateKey } = orderEmailTemplateResolver.resolve(eventType)
        const payload = await orderEmailPayloadBuilder.buildPreview(eventType)

        // Step 3: render the final HTML through the shared email service.
        const rendered = await emailService.renderTemplate(templateKey, payload)

        return {
            eventType,
            templateKey,
            subject: rendered.subject,
            html: rendered.html,
            payload,
        }
    }
}

export const previewOrderEmailTemplateUseCase = new PreviewOrderEmailTemplateUseCase()
