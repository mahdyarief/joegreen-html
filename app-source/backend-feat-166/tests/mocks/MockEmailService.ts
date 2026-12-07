import { vi } from 'vitest'

/**
 * Mock email service shared across integration tests.
 *
 * The mock keeps email delivery fully in-memory so tests can assert on
 * template keys, recipients, and rendered preview calls without hitting
 * Mailgun or the real template rendering pipeline.
 */
export const mockEmailService = {
    send: vi.fn(async () => { }),
    sendTemplate: vi.fn(async () => { }),
    renderTemplate: vi.fn(async () => ({
        subject: 'Mock Subject',
        html: '<html><body>Mock Email</body></html>',
    })),
}
