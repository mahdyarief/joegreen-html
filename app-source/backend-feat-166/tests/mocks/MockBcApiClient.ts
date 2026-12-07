import { vi } from 'vitest'

export const BC_TEST_MOCK_ERROR_CODE = 'BC_TEST_MOCK_UNAVAILABLE'
export const BC_TEST_MOCK_ERROR_MESSAGE =
    'Business Central is mocked as unavailable in integration tests'

/**
 * Test-only BC error that still passes `instanceof BcIntegrationError` after
 * the BC error module is mocked in setup.
 */
export class MockBcIntegrationError extends Error {
    public readonly code = BC_TEST_MOCK_ERROR_CODE
    public readonly isRetryable = true
    public readonly statusCode = undefined

    constructor() {
        super(BC_TEST_MOCK_ERROR_MESSAGE)
        this.name = 'BcIntegrationError'
    }
}

/**
 * Default BC API mock keeps integration tests offline. Individual tests may
 * override `get/post/request` when they need to assert BC-success behavior.
 */
export const mockBcApiClient = {
    get: vi.fn(async () => {
        throw new MockBcIntegrationError()
    }),
    post: vi.fn(async () => {
        throw new MockBcIntegrationError()
    }),
    request: vi.fn(async () => {
        throw new MockBcIntegrationError()
    }),
}

export function resetMockBcApiClient() {
    mockBcApiClient.get.mockReset()
    mockBcApiClient.post.mockReset()
    mockBcApiClient.request.mockReset()

    mockBcApiClient.get.mockImplementation(async () => {
        throw new MockBcIntegrationError()
    })
    mockBcApiClient.post.mockImplementation(async () => {
        throw new MockBcIntegrationError()
    })
    mockBcApiClient.request.mockImplementation(async () => {
        throw new MockBcIntegrationError()
    })
}
