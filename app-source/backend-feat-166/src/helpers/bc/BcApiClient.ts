import axios, {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios'

import {
  buildBcCompanyApiBaseUrl,
  getBcIntegrationConfig,
} from '../../config/BcIntegrationConfig'
import logger from '../../telemetry/logger'
import { sendBackendBcRequestFailedAlert } from '../LarkAlertHelper'
import { fireAndForget } from '../SafeExecute'
import { BcAuthClient } from './BcAuthClient'
import {
  BC_ERROR_SOURCE,
  classifyBcTechnicalAlert,
  toBcIntegrationError,
} from './BcIntegrationError'

type BcRetryRequestConfig = InternalAxiosRequestConfig & {
  _bcRetried?: boolean
}

const BC_COMPANY_ROLE = {
  SALES: 'SALES',
  PRODUCTION: 'PRODUCTION',
} as const

type BcCompanyRole = typeof BC_COMPANY_ROLE[keyof typeof BC_COMPANY_ROLE]

type BcApiClientOptions = {
  companyId: string
  companyRole: BcCompanyRole
}

/** Builds a stable operation label without exposing full URLs or query parameters. */
export function buildBcAlertOperation(method: string, url: string | undefined): string {
  const path = String(url || '').split('?')[0]
  const lastSegment = path.split('/').filter(Boolean).pop() || 'BC_RESOURCE'
  const resource = lastSegment
    .replace(/\(.*\)$/, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase()
    .slice(0, 80) || 'BC_RESOURCE'

  return `${method.trim().toUpperCase() || 'REQUEST'}_${resource}`
}

/**
 * Reusable BC API client for backend-triggered integration calls.
 */
export class BcApiClient {
  private readonly client: AxiosInstance
  readonly companyId: string
  readonly companyRole: BcCompanyRole

  constructor(options: BcApiClientOptions) {
    const bcConfig = getBcIntegrationConfig()
    const companyId = options.companyId.trim()
    this.companyId = companyId
    this.companyRole = options.companyRole

    const apiBaseUrl = buildBcCompanyApiBaseUrl({
      tenantId: bcConfig.tenantId,
      environment: bcConfig.environment,
      apiPublisher: bcConfig.apiPublisher,
      apiGroup: bcConfig.apiGroup,
      apiVersion: bcConfig.apiVersion,
      companyId,
    })

    // Step 1: create an Axios instance scoped to the configured BC company.
    this.client = axios.create({
      baseURL: apiBaseUrl,
      timeout: bcConfig.requestTimeoutMs,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
    })

    // Step 2: attach OAuth bearer token to every request.
    this.client.interceptors.request.use(async (requestConfig: InternalAxiosRequestConfig) => {
      if (bcConfig.apiCallLogEnabled) {
        logger.info('[BC_API_CALL]', {
          method: requestConfig.method?.toUpperCase() || 'GET',
          url: requestConfig.url,
          baseURL: requestConfig.baseURL,
          bcCompanyRole: this.companyRole,
          bcCompanyId: this.companyId,
        })
      }

      const token = await BcAuthClient.getAccessToken()
      requestConfig.headers.set('Authorization', `Bearer ${token}`)
      return requestConfig
    })

    // Step 3: refresh token and retry once on 401, then normalize errors.
    this.client.interceptors.response.use(
      (response: AxiosResponse) => response,
      async (error) => {
        const statusCode = error?.response?.status
        const requestConfig = error?.config as BcRetryRequestConfig | undefined

        if (statusCode === 401 && requestConfig && !requestConfig._bcRetried) {
          // Avoid infinite retry loop and force token refresh.
          requestConfig._bcRetried = true
          await BcAuthClient.clearAccessToken()
          const token = await BcAuthClient.getAccessToken(true)
          requestConfig.headers.set('Authorization', `Bearer ${token}`)
          return this.client.request(requestConfig)
        }

        throw toBcIntegrationError(error, BC_ERROR_SOURCE.API)
      }
    )
  }

  /** Executes one final BC request boundary and emits only eligible technical alerts. */
  private async executeRequest<TResponse>(
    method: string,
    url: string | undefined,
    request: () => Promise<AxiosResponse<TResponse>>
  ): Promise<TResponse> {
    try {
      const response = await request()
      return response.data
    } catch (error) {
      // Alert only at this final boundary so interceptor retries cannot emit duplicates.
      const classification = classifyBcTechnicalAlert(error)
      if (classification.shouldAlert) {
        const operation = buildBcAlertOperation(method, url)
        fireAndForget('BC:DirectRequestLarkAlert', () =>
          sendBackendBcRequestFailedAlert({
            operation,
            companyRole: this.companyRole,
            dependency: classification.dependency,
            errorCode: classification.errorCode,
            errorMessage: classification.errorMessage,
          })
        )
      }

      throw error
    }
  }

  /** Executes a typed BC GET request through the final alert boundary. */
  async get<TResponse>(url: string, config?: AxiosRequestConfig): Promise<TResponse> {
    return this.executeRequest('GET', url, () => this.client.get<TResponse>(url, config))
  }

  /** Executes a typed BC POST request through the final alert boundary. */
  async post<TResponse, TPayload = unknown>(
    url: string,
    payload?: TPayload,
    config?: AxiosRequestConfig
  ): Promise<TResponse> {
    return this.executeRequest('POST', url, () => this.client.post<TResponse>(url, payload, config))
  }

  /** Executes a custom BC request through the same final alert boundary. */
  async request<TResponse>(config: AxiosRequestConfig): Promise<TResponse> {
    return this.executeRequest(
      String(config.method || 'GET'),
      config.url,
      () => this.client.request<TResponse>(config)
    )
  }
}

/** Creates a BC client scoped to sales-side APIs. */
export function createBcSalesApiClient(): BcApiClient {
  const bcConfig = getBcIntegrationConfig()
  return new BcApiClient({
    companyId: bcConfig.salesCompanyId,
    companyRole: BC_COMPANY_ROLE.SALES,
  })
}

/** Creates a BC client scoped to production-side APIs. */
export function createBcProductionApiClient(): BcApiClient {
  const bcConfig = getBcIntegrationConfig()
  return new BcApiClient({
    companyId: bcConfig.productionCompanyId,
    companyRole: BC_COMPANY_ROLE.PRODUCTION,
  })
}
