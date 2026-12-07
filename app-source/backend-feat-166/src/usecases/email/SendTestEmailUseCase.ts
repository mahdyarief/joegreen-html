import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { SendTestEmailSchema } from '../../schemas/EmailSchema'
import { emailService } from '../../helpers/email/EmailService'
import type { EmailTemplateKey } from '../../helpers/email/templates'

export type SendTestEmailResult = {
    to: string[] | string
    subject: string
}

export class SendTestEmailUseCase {
    /**
     * Send a manual test email. Intended for non-production usage.
     */
    async execute(input: unknown): Promise<SendTestEmailResult> {
        const dto = validateAllOrThrow(SendTestEmailSchema, input)

        const subject = dto.subject || 'Email Test'

        if (dto.templateKey) {
            await emailService.sendTemplate(dto.templateKey as EmailTemplateKey, {
                to: dto.to,
                subject,
                data: (dto.data || {}) as any,
            } as any)
        } else {
            const text = dto.text || (dto.html ? undefined : 'Test email from JoeGreen Panel')
            await emailService.send({
                to: dto.to,
                subject,
                text,
                html: dto.html,
            })
        }

        return {
            to: dto.to,
            subject,
        }
    }
}

export const sendTestEmailUseCase = new SendTestEmailUseCase()
