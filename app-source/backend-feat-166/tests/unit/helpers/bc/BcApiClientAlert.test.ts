import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
    const client = {
        get: vi.fn(),
        post: vi.fn(),
        request: vi.fn(),
        interceptors: {
            request: { use: vi.fn() },
            response: { use: vi.fn() },
        },
    }

    return {
        client,
        create: vi.fn(() => client),
        classify: vi.fn(),
        alert: vi.fn(),
        fireAndForget: vi.fn(),
        getAccessToken: vi.fn(),
        clearAccessToken: vi.fn(),
    }
})

vi.mock('axios', () => ({
    default: {
        create: mocks.create,
        isAxiosError: (error: unknown) => Boolean(
            error && typeof error === 'object' && 'isAxiosError' in error
        ),
    },
}))
vi.mock('../../../../src/config/BcIntegrationConfig', () => ({
    getBcIntegrationConfig: () => ({
        tenantId: 'tenant',
        environment: 'Trail',
        apiPublisher: 'publisher',
        apiGroup: 'group',
        apiVersion: 'v2.0',
        salesCompanyId: 'sales-company',
        productionCompanyId: 'production-company',
        requestTimeoutMs: 5000,
        apiCallLogEnabled: false,
    }),
    buildBcCompanyApiBaseUrl: () => 'https://business-central.test/company',
}))
vi.mock('../../../../src/helpers/bc/BcAuthClient', () => ({
    BcAuthClient: {
        getAccessToken: mocks.getAccessToken,
        clearAccessToken: mocks.clearAccessToken,
    },
}))
vi.mock('../../../../src/helpers/bc/BcIntegrationError', async (importOriginal) => ({
    ...await importOriginal<typeof import('../../../../src/helpers/bc/BcIntegrationError')>(),
    classifyBcTechnicalAlert: mocks.classify,
}))
vi.mock('../../../../src/helpers/LarkAlertHelper', () => ({
    sendBackendBcRequestFailedAlert: mocks.alert,
}))
vi.mock('../../../../src/helpers/SafeExecute', () => ({
    fireAndForget: mocks.fireAndForget,
}))
vi.mock('../../../../src/telemetry/logger', () => ({
    default: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))

import { BcApiClient, buildBcAlertOperation } from '../../../../src/helpers/bc/BcApiClient'

describe('BcApiClient alert boundary', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mocks.classify.mockReturnValue({
            shouldAlert: true,
            errorCode: 'BC_HTTP_500',
            errorMessage: 'Business Central unavailable',
        })
        mocks.alert.mockResolvedValue(undefined)
        mocks.getAccessToken.mockResolvedValue('refreshed-token')
        mocks.clearAccessToken.mockResolvedValue(undefined)
        mocks.fireAndForget.mockImplementation((_context: string, fn: () => unknown) => {
            try {
                void Promise.resolve(fn()).catch(() => undefined)
            } catch {
                // The production helper also isolates synchronous notification failures.
            }
        })
    })

    it('builds a stable operation without URL query values or record identifiers', () => {
        expect(buildBcAlertOperation(
            'get',
            '/companies(secret-id)/actJGPResources(record-id)?tenant=private&aid=FIN'
        )).toBe('GET_ACTJGPRESOURCES')
    })

    it('refreshes the access token and retries only the first 401 response', async () => {
        const retriedResponse = { data: { value: [] } }
        mocks.client.request.mockResolvedValueOnce(retriedResponse)
        new BcApiClient({ companyId: 'sales-company', companyRole: 'SALES' })
        const responseErrorHandler = mocks.client.interceptors.response.use.mock.calls[0][1]
        const requestConfig = {
            headers: { set: vi.fn() },
        }

        await expect(responseErrorHandler({
            response: { status: 401 },
            config: requestConfig,
        })).resolves.toBe(retriedResponse)

        expect(requestConfig).toMatchObject({ _bcRetried: true })
        expect(mocks.clearAccessToken).toHaveBeenCalledTimes(1)
        expect(mocks.getAccessToken).toHaveBeenCalledWith(true)
        expect(requestConfig.headers.set).toHaveBeenCalledWith(
            'Authorization',
            'Bearer refreshed-token'
        )
        expect(mocks.client.request).toHaveBeenCalledTimes(1)
    })

    it('does not refresh or retry a second 401 response', async () => {
        new BcApiClient({ companyId: 'sales-company', companyRole: 'SALES' })
        const responseErrorHandler = mocks.client.interceptors.response.use.mock.calls[0][1]
        const error = {
            isAxiosError: true,
            message: 'Request failed with status 401',
            response: { status: 401 },
            config: {
                _bcRetried: true,
                headers: { set: vi.fn() },
            },
        }

        await expect(responseErrorHandler(error)).rejects.toMatchObject({
            code: 'BC_HTTP_401',
        })

        expect(mocks.clearAccessToken).not.toHaveBeenCalled()
        expect(mocks.getAccessToken).not.toHaveBeenCalled()
        expect(mocks.client.request).not.toHaveBeenCalled()
    })

    it('alerts once at the final boundary and rethrows the original technical error', async () => {
        const originalError = new Error('final technical failure')
        mocks.client.get.mockRejectedValueOnce(originalError)
        mocks.classify.mockReturnValueOnce({
            shouldAlert: true,
            errorCode: 'invalid_client',
            errorMessage: 'OAuth request failed',
        })
        const client = new BcApiClient({ companyId: 'sales-company', companyRole: 'SALES' })

        await expect(client.get('/customers')).rejects.toBe(originalError)

        expect(mocks.fireAndForget).toHaveBeenCalledTimes(1)
        expect(mocks.alert).toHaveBeenCalledTimes(1)
        expect(mocks.alert).toHaveBeenCalledWith({
            operation: 'GET_CUSTOMERS',
            companyRole: 'SALES',
            dependency: undefined,
            errorCode: 'invalid_client',
            errorMessage: 'OAuth request failed',
        })
    })

    it('forwards Redis dependency classification to the final alert', async () => {
        const originalError = new Error('token cache unavailable')
        mocks.client.get.mockRejectedValueOnce(originalError)
        mocks.classify.mockReturnValueOnce({
            shouldAlert: true,
            dependency: 'Redis',
            errorCode: 'REDIS_UNAVAILABLE',
            errorMessage: 'Redis dependency prevented direct Business Central communication',
        })
        const client = new BcApiClient({ companyId: 'sales-company', companyRole: 'SALES' })

        await expect(client.get('/customers')).rejects.toBe(originalError)

        expect(mocks.alert).toHaveBeenCalledWith({
            operation: 'GET_CUSTOMERS',
            companyRole: 'SALES',
            dependency: 'Redis',
            errorCode: 'REDIS_UNAVAILABLE',
            errorMessage: 'Redis dependency prevented direct Business Central communication',
        })
    })

    it('does not alert for expected business validation failures', async () => {
        const originalError = new Error('business validation')
        mocks.client.post.mockRejectedValueOnce(originalError)
        mocks.classify.mockReturnValueOnce({
            shouldAlert: false,
            errorCode: 'BC_HTTP_422',
            errorMessage: 'Validation failed',
        })
        const client = new BcApiClient({ companyId: 'sales-company', companyRole: 'SALES' })

        await expect(client.post('/salesOrders', {})).rejects.toBe(originalError)

        expect(mocks.fireAndForget).not.toHaveBeenCalled()
        expect(mocks.alert).not.toHaveBeenCalled()
    })

    it('preserves the original BC error when fire-and-forget delivery rejects', async () => {
        const originalError = new Error('BC unavailable')
        mocks.client.request.mockRejectedValueOnce(originalError)
        mocks.alert.mockRejectedValueOnce(new Error('Lark unavailable'))
        const client = new BcApiClient({ companyId: 'production-company', companyRole: 'PRODUCTION' })

        await expect(client.request({ method: 'GET', url: '/productionOrders' }))
            .rejects.toBe(originalError)
    })
})
