import Mailgun from 'mailgun.js'
import formData from 'form-data'
import config from '../../config/AllConfig'

export type MailgunClient = ReturnType<InstanceType<typeof Mailgun>['client']>

// Singleton client to avoid re-creating HTTP configuration for every send.
let cachedClient: MailgunClient | null = null

/**
 * Validate Mailgun configuration before sending.
 * Throws when required env values are missing.
 */
export const validateMailgunConfig = () => {
    const { MAILGUN_API_KEY, MAILGUN_DOMAIN, MAILGUN_FROM } = config.env

    if (!MAILGUN_API_KEY) {
        throw new Error('MAILGUN_API_KEY is required')
    }
    if (!MAILGUN_DOMAIN) {
        throw new Error('MAILGUN_DOMAIN is required')
    }
    if (!MAILGUN_FROM) {
        throw new Error('MAILGUN_FROM is required')
    }
}

/**
 * Lazily initialize Mailgun client (fail-fast on missing config).
 * Usage:
 *   const mg = getMailgunClient()
 */
export const getMailgunClient = (): MailgunClient => {
    if (cachedClient) return cachedClient

    validateMailgunConfig()

    const { MAILGUN_API_KEY, MAILGUN_BASE_URL } = config.env

    const mailgun = new Mailgun(formData)
    cachedClient = mailgun.client({
        username: 'api',
        key: MAILGUN_API_KEY,
        url: MAILGUN_BASE_URL,
    })

    return cachedClient
}

/**
 * Accessor helper for config-driven domain.
 */
export const getMailgunDomain = (): string => {
    validateMailgunConfig()
    return config.env.MAILGUN_DOMAIN
}

/**
 * Accessor helper for config-driven sender address.
 */
export const getMailgunFrom = (): string => {
    validateMailgunConfig()
    return config.env.MAILGUN_FROM
}
