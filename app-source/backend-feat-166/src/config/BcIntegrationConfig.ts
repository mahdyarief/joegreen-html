import config from './AllConfig'

// appRole separates backend and worker Redis token cache keys.
export type BcAppRole = 'backend' | 'worker'

export type BcIntegrationConfig = {
  appRole: BcAppRole
  tenantId: string
  environment: string
  salesCompanyId: string
  productionCompanyId: string
  clientId: string
  clientSecret: string
  scope: string
  apiPublisher: string
  apiGroup: string
  apiVersion: string
  requestTimeoutMs: number
  tokenRefreshBufferSeconds: number
  apiCallLogEnabled: boolean
  oauthTokenUrl: string
}

type BcCompanyApiBaseUrlParams = Pick<
  BcIntegrationConfig,
  'tenantId' | 'environment' | 'apiPublisher' | 'apiGroup' | 'apiVersion'
> & {
  companyId: string
}

type BcODataFunctionUrlParams = Pick<
  BcIntegrationConfig,
  'tenantId' | 'environment'
> & {
  functionName: string
  companyId: string
}

// Required only when BC client is used; app startup can still run without BC envs.
const BC_REQUIRED_ENV_KEYS = [
  'BC_TENANT_ID',
  'BC_ENVIRONMENT',
  'BC_SALES_COMPANY_ID',
  'BC_PRODUCTION_COMPANY_ID',
  'BC_CLIENT_ID',
  'BC_CLIENT_SECRET',
] as const

// Unknown role falls back to backend because this file belongs to backend repo.
function normalizeAppRole(value: string): BcAppRole {
  return value === 'worker' ? 'worker' : 'backend'
}

// Throw env names only, never secret values.
function assertRequiredBcEnv() {
  const missingKeys = BC_REQUIRED_ENV_KEYS.filter((key) => !String(config.env[key] || '').trim())

  if (missingKeys.length > 0) {
    throw new Error(`Missing Business Central config: ${missingKeys.join(', ')}`)
  }
}

export function buildBcCompanyApiBaseUrl(params: BcCompanyApiBaseUrlParams): string {
  return `https://api.businesscentral.dynamics.com/v2.0/${params.tenantId}/${params.environment}/api/${params.apiPublisher}/${params.apiGroup}/${params.apiVersion}/companies(${params.companyId})`
}

/**
 * Build a direct ODataV4 function URL for BC functions that are not exposed
 * under the custom AppCentric API route.
 */
export function buildBcODataFunctionUrl(params: BcODataFunctionUrlParams): string {
  const company = encodeURIComponent(params.companyId)
  return `https://api.businesscentral.dynamics.com/v2.0/${params.tenantId}/${params.environment}/ODataV4/${params.functionName}?company=${company}`
}

/**
 * Build a validated BC config object with derived OAuth and custom API URLs.
 */
export function getBcIntegrationConfig(): BcIntegrationConfig {
  assertRequiredBcEnv()

  // Trim URL/path components to avoid hard-to-see env whitespace issues.
  const tenantId = config.env.BC_TENANT_ID.trim()
  const environment = config.env.BC_ENVIRONMENT.trim()
  const salesCompanyId = config.env.BC_SALES_COMPANY_ID.trim()
  const productionCompanyId = config.env.BC_PRODUCTION_COMPANY_ID.trim()
  const apiPublisher = config.env.BC_API_PUBLISHER.trim()
  const apiGroup = config.env.BC_API_GROUP.trim()
  const apiVersion = config.env.BC_API_VERSION.trim()

  return {
    appRole: normalizeAppRole(config.env.BC_APP_ROLE),
    tenantId,
    environment,
    salesCompanyId,
    productionCompanyId,
    clientId: config.env.BC_CLIENT_ID.trim(),
    clientSecret: config.env.BC_CLIENT_SECRET,
    scope: config.env.BC_SCOPE.trim(),
    apiPublisher,
    apiGroup,
    apiVersion,
    requestTimeoutMs: config.env.BC_REQUEST_TIMEOUT_MS,
    tokenRefreshBufferSeconds: config.env.BC_TOKEN_REFRESH_BUFFER_SECONDS,
    apiCallLogEnabled: config.env.BC_API_CALL_LOG_ENABLED,
    // Microsoft Entra client credentials endpoint.
    oauthTokenUrl: `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
  }
}
