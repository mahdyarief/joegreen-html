import dotenv from 'dotenv'
import { ORDER } from '../constants/AppConstants'

/** Load application settings; PO database identity is explicit rather than inferred from APP_ENV. */
export default function EnvConfig() {
  dotenv.config({ quiet: true })

  const APP_ENV = String(process.env.APP_ENV || 'development')
  // Invalid supplied prefixes fail startup; omission remains null for create's logged configuration guard.
  const configuredOrderPoEnvCode = String(process.env.ORDER_PO_ENV_CODE || '').trim().toUpperCase()
  const ORDER_PO_ENV_CODE = ORDER.CUSTOMER_PO.ENV_CODES.find((code) => code === configuredOrderPoEnvCode) ?? null
  if (configuredOrderPoEnvCode && ORDER_PO_ENV_CODE === null) {
    throw new Error(`ORDER_PO_ENV_CODE must be one of: ${ORDER.CUSTOMER_PO.ENV_CODES.join(', ')}`)
  }
  /** Reads a positive integer within the supported upper bound. */
  const parsePositiveInt = (value: string | undefined, fallback: number, maximum = Number.MAX_SAFE_INTEGER) => {
    const parsed = Number(value)
    return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= maximum ? parsed : fallback
  }
  /** Reads a valid IANA timezone or returns the operational default. */
  const parseTimeZone = (value: string | undefined, fallback: string) => {
    const timeZone = String(value || fallback).trim()
    try {
      new Intl.DateTimeFormat('en', { timeZone }).format()
      return timeZone
    } catch {
      return fallback
    }
  }
  const DROPDOWN_MAX_PAGE_SIZE = parsePositiveInt(process.env.DROPDOWN_MAX_PAGE_SIZE, 100)
  const DROPDOWN_DEFAULT_PAGE_SIZE = Math.min(
    parsePositiveInt(process.env.DROPDOWN_DEFAULT_PAGE_SIZE, 100),
    DROPDOWN_MAX_PAGE_SIZE
  )
  const ITEM_DROPDOWN_DEFAULT_PAGE_SIZE = Math.min(
    parsePositiveInt(process.env.ITEM_DROPDOWN_DEFAULT_PAGE_SIZE, 20),
    DROPDOWN_MAX_PAGE_SIZE
  )

  return {
    // App Environment
    APP_ENV,
    // No fallback: PO creation must require an explicit database environment identity.
    ORDER_PO_ENV_CODE,
    // Operator-facing deployment label shown by health/version endpoints.
    APP_INSTANCE_NAME: String(process.env.APP_INSTANCE_NAME || 'JoeGreen API'),
    IS_PRODUCTION: APP_ENV === 'production',
    IS_DEVELOPMENT: APP_ENV === 'development',

    // Build Metadata (set via CI/CD or build script)
    BUILD_TIME: String(process.env.BUILD_TIME || new Date().toISOString()),
    GIT_COMMIT: String(process.env.GIT_COMMIT || 'unknown'),
    GIT_BRANCH: String(process.env.GIT_BRANCH || 'unknown'),

    // API Keys
    API_KEY: String(process.env.API_KEY),
    ACCESS_KEY: String(process.env.ACCESS_KEY),
    ACCESS_EXP: String(process.env.ACCESS_EXP),
    ACCESS_EXP_MOBILE: String(process.env.ACCESS_EXP_MOBILE || '7d'),

    // Host
    HOST_PROTOCOL: String(process.env.HOST_PROTOCOL),
    HOST_DOMAIN: String(process.env.HOST_DOMAIN),
    HOST_PORT: Number(process.env.HOST_PORT || process.env.PORT || 3000),

    // CORS (comma-separated origins, or '*' for all)
    CORS_ORIGINS: String(process.env.CORS_ORIGINS || '*'),

    // Database
    DB_DIALECT: String(process.env.DB_DIALECT),
    DB_HOST: String(process.env.DB_HOST),
    DB_PORT: Number(process.env.DB_PORT),
    DB_NAME: String(process.env.DB_NAME),
    DB_USERNAME: String(process.env.DB_USERNAME),
    DB_PASSWORD: String(process.env.DB_PASSWORD),
    DB_TIMEZONE: String(process.env.DB_TIMEZONE || '+00:00'),
    DB_POOL_MAX: Number(process.env.DB_POOL_MAX),
    DB_POOL_MIN: Number(process.env.DB_POOL_MIN),
    DB_POOL_ACQUIRE: Number(process.env.DB_POOL_ACQUIRE),
    DB_POOL_IDLE: Number(process.env.DB_POOL_IDLE),
    DB_LOGGING: process.env.DB_LOGGING === 'true',
    DB_SLOW_QUERY_LOGGING: process.env.DB_SLOW_QUERY_LOGGING === 'true',
    DB_SLOW_QUERY_THRESHOLD: Number(process.env.DB_SLOW_QUERY_THRESHOLD || 1000), // ms
    DB_SOCKET_PATH: process.env.DB_SOCKET_PATH, // Optional: for Cloud SQL via unix socket

    // App Settings
    TB_FETCH_LIMIT: Number(process.env.TB_FETCH_LIMIT),
    LANG_ACTIVE: String(process.env.LANG_ACTIVE),
    APP_TZ: String(process.env.APP_TZ || 'Asia/Singapore'),
    DROPDOWN_DEFAULT_PAGE_SIZE,
    DROPDOWN_MAX_PAGE_SIZE,
    ITEM_DROPDOWN_DEFAULT_PAGE_SIZE,
    PRODUCT_MASTER_ADMIN_CREATE_ENABLED: process.env.PRODUCT_MASTER_ADMIN_CREATE_ENABLED === 'true',
    PRODUCT_MASTER_ADMIN_DELETE_ENABLED: process.env.PRODUCT_MASTER_ADMIN_DELETE_ENABLED === 'true',

    // Logger Settings
    LOGGER_LEVEL: String(process.env.LOGGER_LEVEL || 'info'),
    LOGGER_MODE: String(process.env.LOGGER_MODE || 'console'), // 'console' | 'collector'
    LOGGER_PRETTY: process.env.LOGGER_PRETTY === 'true',
    LOGGER_ENABLE_MORGAN: process.env.LOGGER_ENABLE_MORGAN !== 'false',

    // Rate Limit (API Protection)
    RATE_LIMIT_GLOBAL_MAX: Number(process.env.RATE_LIMIT_GLOBAL_MAX || 1000),
    RATE_LIMIT_GLOBAL_WINDOW_MS: Number(process.env.RATE_LIMIT_GLOBAL_WINDOW_MS || 15 * 60 * 1000),
    RATE_LIMIT_LOGIN_MAX: Number(process.env.RATE_LIMIT_LOGIN_MAX || 5),
    RATE_LIMIT_LOGIN_WINDOW_MS: Number(process.env.RATE_LIMIT_LOGIN_WINDOW_MS || 5 * 60 * 1000),
    RATE_LIMIT_LOGIN_MOBILE_MAX: Number(process.env.RATE_LIMIT_LOGIN_MOBILE_MAX || 5),
    RATE_LIMIT_LOGIN_MOBILE_WINDOW_MS: Number(process.env.RATE_LIMIT_LOGIN_MOBILE_WINDOW_MS || 5 * 60 * 1000),
    RATE_LIMIT_FORGOT_MAX: Number(process.env.RATE_LIMIT_FORGOT_MAX || 3),
    RATE_LIMIT_FORGOT_WINDOW_MS: Number(process.env.RATE_LIMIT_FORGOT_WINDOW_MS || 15 * 60 * 1000),
    RBAC_ENFORCEMENT: process.env.RBAC_ENFORCEMENT !== 'false',

    // OpenTelemetry Settings
    OTEL_ENABLED: process.env.OTEL_ENABLED === 'true',
    OTEL_ENDPOINT: String(process.env.OTEL_ENDPOINT || ''),
    OTEL_DIAG_ENABLED: process.env.OTEL_DIAG_ENABLED === 'true',
    OTEL_SAMPLER_RATIO: parseFloat(process.env.OTEL_SAMPLER_RATIO || '0.1'),
    OTEL_SERVICE_NAME: String(process.env.OTEL_SERVICE_NAME || ''),
    GCP_PROJECT_ID: String(process.env.GCP_PROJECT_ID || ''),
    // serviceVersion: getOptionalEnv('OTEL_SERVICE_VERSION', parseString),
    // environment: getOptionalEnv('OTEL_ENVIRONMENT', parseString),

    // Cache Settings
    CACHE_STORAGE: String(process.env.CACHE_STORAGE),
    CACHE_HASH_QUERY: process.env.CACHE_HASH_QUERY !== 'false',
    REDIS_HOST: String(process.env.REDIS_HOST || 'localhost'),
    REDIS_PORT: Number(process.env.REDIS_PORT || 6379),
    REDIS_PASSWORD: String(process.env.REDIS_PASSWORD || ''),
    // Prefix for custom Redis keys such as cache, rate limit, and BC OAuth token keys.
    REDIS_KEY_PREFIX: String(process.env.REDIS_KEY_PREFIX || '').trim(),
    // BullMQ has its own prefix option; keep it separate from ioredis keyPrefix.
    BULLMQ_PREFIX: String(process.env.BULLMQ_PREFIX || '').trim(),

    // Business Central / Navision Integration
    BC_APP_ROLE: String(process.env.BC_APP_ROLE || 'backend'),
    BC_TENANT_ID: String(process.env.BC_TENANT_ID || ''),
    BC_ENVIRONMENT: String(process.env.BC_ENVIRONMENT || ''),
    BC_SALES_COMPANY_ID: String(process.env.BC_SALES_COMPANY_ID || ''),
    BC_PRODUCTION_COMPANY_ID: String(process.env.BC_PRODUCTION_COMPANY_ID || ''),
    BC_CLIENT_ID: String(process.env.BC_CLIENT_ID || ''),
    BC_CLIENT_SECRET: String(process.env.BC_CLIENT_SECRET || ''),
    BC_SCOPE: String(process.env.BC_SCOPE || 'https://api.businesscentral.dynamics.com/.default'),
    BC_API_PUBLISHER: String(process.env.BC_API_PUBLISHER || 'appCentric'),
    BC_API_GROUP: String(process.env.BC_API_GROUP || 'actJGP'),
    BC_API_VERSION: String(process.env.BC_API_VERSION || 'v2.0'),
    BC_REQUEST_TIMEOUT_MS: parsePositiveInt(process.env.BC_REQUEST_TIMEOUT_MS, 30000),
    BC_TOKEN_REFRESH_BUFFER_SECONDS: parsePositiveInt(process.env.BC_TOKEN_REFRESH_BUFFER_SECONDS, 300),
    BC_API_CALL_LOG_ENABLED: process.env.BC_API_CALL_LOG_ENABLED !== 'false',
    // Controls Generate QR -> BC Create Production Order outbox/enqueue.
    BC_CREATE_PROD_ORDER_FROM_QR_ENABLED: process.env.BC_CREATE_PROD_ORDER_FROM_QR_ENABLED === 'true',
    BC_CREATE_PROD_ORDER_LOCATION_CODE: String(process.env.BC_CREATE_PROD_ORDER_LOCATION_CODE || 'MAIN').trim() || 'MAIN',
    // Controls Production Entry outbox/enqueue only; BC pull sync can still run while this is disabled.
    BC_PRODUCTION_OUTPUT_PUSH_ENABLED: process.env.BC_PRODUCTION_OUTPUT_PUSH_ENABLED === 'true',
    BC_MASTER_CUSTOMER_SYNC_CRON: String(process.env.BC_MASTER_CUSTOMER_SYNC_CRON || '0 30 0 * * *'),
    BC_MASTER_ITEM_SYNC_CRON: String(process.env.BC_MASTER_ITEM_SYNC_CRON || '0 0 1 * * *'),
    BC_BSO_SYNC_CRON: String(process.env.BC_BSO_SYNC_CRON || '0 30 2 * * *'),
    // Schedule the standalone Resource pull using the BC pull scheduler timezone.
    BC_RESOURCE_SYNC_CRON: String(process.env.BC_RESOURCE_SYNC_CRON || '0 0 3 * * *'),
    BC_PROD_ORDER_SYNC_CRON: String(process.env.BC_PROD_ORDER_SYNC_CRON || '0 0 3 * * *'),

    // Lark delivery is opt-in and configured independently in backend and worker deployments.
    // Master switch for backend alert delivery.
    LARK_ALERT_ENABLED: process.env.LARK_ALERT_ENABLED === 'true',
    // Deployment label displayed in each card.
    LARK_ALERT_ENVIRONMENT: String(process.env.LARK_ALERT_ENVIRONMENT || APP_ENV),
    // Operator-facing time zone; UTC is always included separately.
    LARK_ALERT_TIME_ZONE: parseTimeZone(process.env.LARK_ALERT_TIME_ZONE, 'Asia/Jakarta'),
    // Lark Custom Bot destination and optional signature credential.
    LARK_ALERT_WEBHOOK_URL: String(process.env.LARK_ALERT_WEBHOOK_URL || ''),
    LARK_ALERT_SIGNING_SECRET: String(process.env.LARK_ALERT_SIGNING_SECRET || ''),
    // Duplicate suppression period and service-wide alert-storm cap.
    LARK_ALERT_COOLDOWN_SECONDS: parsePositiveInt(process.env.LARK_ALERT_COOLDOWN_SECONDS, 900, 86400),
    LARK_ALERT_RATE_LIMIT_PER_MINUTE: parsePositiveInt(process.env.LARK_ALERT_RATE_LIMIT_PER_MINUTE, 20, 100),
    // Maximum wait for each webhook delivery attempt.
    LARK_ALERT_TIMEOUT_MS: parsePositiveInt(process.env.LARK_ALERT_TIMEOUT_MS, 5000, 10000),
    // Base URL used to create exact Run ID links to BC Integration Logs.
    LARK_ALERT_LOG_CENTER_URL: String(process.env.LARK_ALERT_LOG_CENTER_URL || '').replace(/\/$/, ''),
    // Enables @All only for channels that require broad escalation.
    LARK_ALERT_MENTION_ALL_ENABLED: process.env.LARK_ALERT_MENTION_ALL_ENABLED === 'true',

    // Daily upload cleanup scheduler; kept env-driven so MYSG and ID can be staggered.
    UPLOAD_CLEANUP_CRON: String(process.env.UPLOAD_CLEANUP_CRON || '0 30 4 * * *'),

    // Item Settings
    ITEM_LOW_STOCK_THRESHOLD: Number(process.env.ITEM_LOW_STOCK_THRESHOLD || 10),

    // Reset Password (Email)
    RESET_PASSWORD_TTL_MIN: Number(process.env.RESET_PASSWORD_TTL_MIN || 60),
    RESET_PASSWORD_PATH: String(process.env.RESET_PASSWORD_PATH || '/reset-password'),

    // Storage Settings
    STORAGE_PROVIDER: String(process.env.STORAGE_PROVIDER || 'gcs'), // 'gcs' | 's3'
    API_URL: String(process.env.API_URL || 'http://localhost:3000'),
    QR_ORDER_WEB_BASE_URL: String(process.env.QR_ORDER_WEB_BASE_URL || ''),
    FE_BASE_URL: String(process.env.FE_BASE_URL || ''),
    PRESIGNED_URL_EXPIRES_MINUTES: Number(process.env.PRESIGNED_URL_EXPIRES_MINUTES || 15),
    CDN_URL: String(process.env.CDN_URL || ''),

    // Mailgun Settings
    MAILGUN_API_KEY: String(process.env.MAILGUN_API_KEY || ''),
    MAILGUN_DOMAIN: String(process.env.MAILGUN_DOMAIN || ''),
    MAILGUN_FROM: String(process.env.MAILGUN_FROM || ''),
    MAILGUN_BASE_URL: String(process.env.MAILGUN_BASE_URL || 'https://api.mailgun.net'),

    // GCS Settings
    GCS_BUCKET: String(process.env.GCS_BUCKET || ''),
    GCS_PROJECT_ID: String(process.env.GCS_PROJECT_ID || ''),
    GCS_CLIENT_EMAIL: String(process.env.GCS_CLIENT_EMAIL || ''),
    GCS_PRIVATE_KEY: String(process.env.GCS_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    GCS_PUBLIC_URL: String(process.env.GCS_PUBLIC_URL || ''),

    // S3 Settings
    AWS_BUCKET: String(process.env.AWS_BUCKET || ''),
    AWS_REGION: String(process.env.AWS_REGION || ''),
    AWS_ACCESS_KEY_ID: String(process.env.AWS_ACCESS_KEY_ID || ''),
    AWS_SECRET_ACCESS_KEY: String(process.env.AWS_SECRET_ACCESS_KEY || ''),
    S3_PUBLIC_URL: String(process.env.S3_PUBLIC_URL || ''),
  }
}
