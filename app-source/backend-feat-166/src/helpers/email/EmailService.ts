import path from 'path'
import ejs from 'ejs'
import { getMailgunClient, getMailgunDomain, getMailgunFrom } from './MailgunClient'
import { EmailTemplateDataMap, EmailTemplateKey, getEmailTemplate } from './templates'

export type EmailSendOptions = {
    to: string[] | string
    subject: string
    text?: string
    html?: string
    from?: string
}

export type SendTemplateOptions<K extends EmailTemplateKey> = {
    to: string[] | string
    data: EmailTemplateDataMap[K]
    subject?: string
    text?: string
    html?: string
    from?: string
}

/**
 * Render EJS template to HTML string for email payloads.
 * Usage:
 *   const html = await renderTemplate('views/emails/order/order-confirmed.ejs', data)
 */
const renderTemplate = async (templatePath: string, data: Record<string, unknown>) => {
    const absolutePath = path.resolve(process.cwd(), templatePath)
    return new Promise<string>((resolve, reject) => {
        ejs.renderFile(absolutePath, data, (err: Error | null, str?: string) => {
            if (err) return reject(err)
            resolve(str || '')
        })
    })
}

export class EmailService {
    /**
     * Render template by registry key without sending email.
     * Useful for preview endpoints and dry-run validations.
     *
     * @param key Registered template key.
     * @param data Template payload.
     * @returns Resolved subject and rendered HTML.
     */
    async renderTemplate<K extends EmailTemplateKey>(
        key: K,
        data: EmailTemplateDataMap[K]
    ): Promise<{ subject: string; html: string }> {
        const template = getEmailTemplate(key)
        const html = await renderTemplate(template.templatePath, data)
        const subject = template.subject(data)

        return { subject, html }
    }

    /**
     * Send raw text/html email (no template registry).
     * Usage:
     *   await emailService.send({ to, subject, html })
     */
    async send(options: EmailSendOptions): Promise<void> {
        if (!options.text && !options.html) {
            throw new Error('Email content is required (text or html).')
        }

        const mg = getMailgunClient()
        const domain = getMailgunDomain()
        const from = options.from || getMailgunFrom()

        const content = options.html
            ? { html: options.html, ...(options.text ? { text: options.text } : {}) }
            : { text: options.text }

        const message = {
            from,
            to: options.to,
            subject: options.subject,
            ...content,
        }

        // mailgun.js message types are not exported as module types; cast for compatibility.
        await mg.messages.create(domain, message as any)
    }

    /**
     * Send email by template key (registry-driven).
     * Usage:
     *   await emailService.sendTemplate('orderCreatedCustomerApprover', { to, data })
     */
    async sendTemplate<K extends EmailTemplateKey>(
        key: K,
        options: SendTemplateOptions<K>
    ): Promise<void> {
        // Render only when caller does not provide prebuilt HTML.
        const rendered = options.html
            ? null
            : await this.renderTemplate(key, options.data)
        const html = options.html || rendered!.html
        const subject = options.subject || rendered!.subject

        await this.send({
            to: options.to,
            subject,
            text: options.text,
            html,
            from: options.from,
        })
    }

}

export const emailService = new EmailService()
