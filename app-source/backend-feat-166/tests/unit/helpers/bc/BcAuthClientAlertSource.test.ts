import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
    post: vi.fn(),
    cacheGet: vi.fn(),
    cacheSet: vi.fn(),
    cacheDel: vi.fn(),
}))

vi.mock('axios', () => ({
    default: {
        post: mocks.post,
        isAxiosError: (error: unknown) => Boolean(
            error && typeof error === 'object' && 'isAxiosError' in error
        ),
    },
}))
vi.mock('../../../../src/config/BcIntegrationConfig', () => ({
    getBcIntegrationConfig: () => ({
        clientId: 'client-id',
        clientSecret: 'client-secret',
        scope: 'https://business-central.test/.default',
        oauthTokenUrl: 'https://login.test/oauth2/token',
        requestTimeoutMs: 5000,
        tokenRefreshBufferSeconds: 300,
    }),
}))
vi.mock('../../../../src/helpers/bc/BcTokenCache', () => ({
    BcTokenCache: {
        get: mocks.cacheGet,
        set: mocks.cacheSet,
        del: mocks.cacheDel,
    },
}))

import { BcAuthClient } from '../../../../src/helpers/bc/BcAuthClient'
import { BC_ERROR_SOURCE } from '../../../../src/helpers/bc/BcIntegrationError'

describe('BcAuthClient token-cache error source', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mocks.cacheGet.mockResolvedValue(null)
        mocks.cacheSet.mockResolvedValue(undefined)
        mocks.cacheDel.mockResolvedValue(undefined)
        mocks.post.mockResolvedValue({
            data: {
                access_token: 'access-token',
                token_type: 'Bearer',
                expires_in: 3600,
            },
        })
    })

    /** Creates a common Redis connection error that does not contain the word Redis. */
    function genericConnectionError(): Error {
        return new Error('connect ECONNREFUSED 10.0.0.8:6379')
    }

    it('marks cache-read failures as Redis dependency errors', async () => {
        mocks.cacheGet.mockRejectedValueOnce(genericConnectionError())

        await expect(BcAuthClient.getAccessToken()).rejects.toMatchObject({
            source: BC_ERROR_SOURCE.REDIS,
        })
        expect(mocks.post).not.toHaveBeenCalled()
    })

    it('preserves the Redis source when caching a refreshed token fails', async () => {
        mocks.cacheSet.mockRejectedValueOnce(genericConnectionError())

        await expect(BcAuthClient.getAccessToken()).rejects.toMatchObject({
            source: BC_ERROR_SOURCE.REDIS,
        })
    })

    it('marks cache-clear failures as Redis dependency errors', async () => {
        mocks.cacheDel.mockRejectedValueOnce(genericConnectionError())

        await expect(BcAuthClient.clearAccessToken()).rejects.toMatchObject({
            source: BC_ERROR_SOURCE.REDIS,
        })
    })

    it('marks OAuth provider failures as OAuth errors', async () => {
        mocks.post.mockRejectedValueOnce({
            isAxiosError: true,
            message: 'Request failed with status 400',
            response: {
                status: 400,
                data: {
                    error: 'invalid_client',
                    error_description: 'Invalid client credentials',
                },
            },
        })

        await expect(BcAuthClient.getAccessToken()).rejects.toMatchObject({
            source: BC_ERROR_SOURCE.OAUTH,
            code: 'invalid_client',
        })
    })
})
