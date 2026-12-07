import { describe, expect, it } from 'vitest'

import {
    BC_ERROR_SOURCE,
    classifyBcTechnicalAlert,
    toBcIntegrationError,
} from '../../../../src/helpers/bc/BcIntegrationError'

/** Builds the minimal Axios failure shape required by the classifier. */
function axiosError(status?: number, code?: string, data?: unknown): unknown {
    return {
        name: 'AxiosError',
        message: status ? `Request failed with status ${status}` : 'Network unavailable',
        isAxiosError: true,
        code,
        response: status ? { status, data } : undefined,
    }
}

describe('BcIntegrationError alert classification', () => {
    it.each([400, 422])('does not alert for API business validation HTTP %i', (status) => {
        const error = toBcIntegrationError(
            axiosError(status, undefined, { error: { code: 'BusinessRule', message: 'Not allowed' } }),
            BC_ERROR_SOURCE.API
        )

        expect(classifyBcTechnicalAlert(error)).toMatchObject({
            shouldAlert: false,
            errorCode: 'BusinessRule',
        })
    })

    it.each([401, 403, 404, 429, 500])('alerts for technical API HTTP %i', (status) => {
        const error = toBcIntegrationError(axiosError(status), BC_ERROR_SOURCE.API)

        expect(classifyBcTechnicalAlert(error).shouldAlert).toBe(true)
    })

    it('alerts for a final OAuth failure even when the provider returns HTTP 400', () => {
        const error = toBcIntegrationError(
            axiosError(400, undefined, { error: 'invalid_client', error_description: 'Invalid secret' }),
            BC_ERROR_SOURCE.OAUTH
        )

        expect(classifyBcTechnicalAlert(error)).toMatchObject({
            shouldAlert: true,
            errorCode: 'invalid_client',
        })
    })

    it('classifies network and timeout failures as technical alerts', () => {
        expect(classifyBcTechnicalAlert(axiosError(undefined, 'ECONNRESET')).shouldAlert).toBe(true)
        expect(classifyBcTechnicalAlert(axiosError(undefined, 'ETIMEDOUT'))).toMatchObject({
            shouldAlert: true,
            errorCode: 'BC_TIMEOUT',
        })
    })

    it('returns a sanitized Redis dependency alert without connection details', () => {
        const classification = classifyBcTechnicalAlert(
            new Error("Redis connection is closed at redis://admin:secret@10.0.0.8:6379")
        )

        expect(classification).toEqual({
            shouldAlert: true,
            dependency: 'Redis',
            errorCode: 'REDIS_UNAVAILABLE',
            errorMessage: 'Redis dependency prevented direct Business Central communication',
        })
        expect(JSON.stringify(classification)).not.toContain('10.0.0.8')
        expect(JSON.stringify(classification)).not.toContain('secret')
    })

    it('classifies an explicitly sourced generic connection error as Redis', () => {
        const error = toBcIntegrationError(
            new Error('connect ECONNREFUSED 10.0.0.8:6379'),
            BC_ERROR_SOURCE.REDIS
        )

        expect(classifyBcTechnicalAlert(error)).toEqual({
            shouldAlert: true,
            dependency: 'Redis',
            errorCode: 'REDIS_UNAVAILABLE',
            errorMessage: 'Redis dependency prevented direct Business Central communication',
        })
    })
})
