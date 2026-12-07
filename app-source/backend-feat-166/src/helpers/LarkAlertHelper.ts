import axios from 'axios'
import crypto from 'node:crypto'

import config from '../config/AllConfig'
import logger from '../telemetry/logger'
import {
  claimAlertCooldown,
  claimAlertRateLimit,
  releaseAlertCooldown,
} from './notification/LarkAlertThrottler'

const MAX_ERROR_MESSAGE_LENGTH = 1200
const MAX_FIELD_LENGTH = 160
const ALERT_RATE_LIMIT_WINDOW_SECONDS = 60
const BC_QUEUE_ENQUEUE_FAILED_EVENT = 'BC_QUEUE_ENQUEUE_FAILED'
const BACKEND_BC_REQUEST_FAILED_EVENT = 'BACKEND_BC_REQUEST_FAILED'
const BACKEND_DEPENDENCY_FAILED_EVENT = 'BACKEND_DEPENDENCY_FAILED'
const SENSITIVE_URL_PARAMETER_PATTERN = /([?&](?:access_token|refresh_token|id_token|client_secret|clientSecret|password|token|secret|signature|sig|api_key|apikey|code)=)[^&\s}"']+/gi

// Prevent repeated configuration warnings from adding noise to application logs.
let hasLoggedMissingWebhook = false

/** Input required when a persisted integration run fails before reaching BullMQ. */
export type BcQueueEnqueueFailedAlert = {
  runId: string
  queueName: string
  domain: string
  errorCode: string
  errorMessage: string
}

/** Input required when a synchronous backend request cannot communicate with BC. */
export type BackendBcRequestFailedAlert = {
  operation: string
  companyRole: string
  dependency?: 'Redis'
  errorCode: string
  errorMessage: string
}

/** Internal normalized event shared by payload, throttling, and delivery policies. */
export type BackendAlertEvent = {
  code: string
  title: string
  queueName?: string
  domain?: string
  runId?: string
  operation?: string
  companyRole?: string
  dependency?: string
  errorCode: string
  errorMessage: string
  occurredAt: Date
}

type LarkWebhookResponse = {
  code?: number
}

/** Marks a valid HTTP response that Lark rejected and must not be retried. */
class LarkWebhookRejectedError extends Error {}

/** Truncates display content while preserving a visible omission marker. */
function truncate(value: string, maximumLength: number): string {
  if (value.length <= maximumLength) return value
  return `${value.slice(0, maximumLength - 3)}...`
}

/** Redacts URL credentials while preserving safe host, path, and query context. */
function sanitizeUrl(value: string): string {
  return value
    .replace(/(https?:\/\/)[^/\s:@]+:[^@\s/]+@/gi, '$1[REDACTED]@')
    .replace(SENSITIVE_URL_PARAMETER_PATTERN, '$1[REDACTED]')
}

/** Removes control characters and common credential patterns before external delivery. */
export function sanitizeAlertText(value: string, maximumLength = MAX_FIELD_LENGTH): string {
  return truncate(
    value
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
      .replace(/https?:\/\/[^\s]+/gi, sanitizeUrl)
      .replace(
        /\b(client_secret|clientSecret|password|token|secret)\b\s*[:=]\s*[^,\s}"']+/gi,
        '$1=[REDACTED]'
      )
      .replace(/\s+/g, ' ')
      .trim(),
    maximumLength
  )
}

/** Creates the HMAC-SHA256 signature required by a signed Lark webhook. */
export function createSignature(timestamp: string, secret: string): string {
  return crypto.createHmac('sha256', `${timestamp}\n${secret}`).update('').digest('base64')
}

/** Formats an operator-friendly local timestamp while preserving canonical UTC. */
export function formatAlertOccurredAt(date: Date): string {
  const localTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: config.env.LARK_ALERT_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(date)
  const timeZoneLabel = config.env.LARK_ALERT_TIME_ZONE === 'Asia/Jakarta'
    ? 'WIB'
    : config.env.LARK_ALERT_TIME_ZONE

  return `Occurred at ${localTime} ${timeZoneLabel}\nUTC: ${date.toISOString()}`
}

/** Builds an exact Log Center link for the persisted integration run. */
export function buildLogCenterUrl(runId: string): string | undefined {
  const baseUrl = config.env.LARK_ALERT_LOG_CENTER_URL
  if (!baseUrl) return undefined

  const separator = baseUrl.includes('?') ? '&' : '?'
  return `${baseUrl}${separator}search=${encodeURIComponent(runId)}&searchField=RUN_ID`
}

/** Removes volatile identifiers so equivalent failures share one cooldown. */
export function normalizeErrorTemplate(message: string): string {
  return message
    .replace(
      /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi,
      '{uuid}'
    )
    .replace(/\b\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?\b/gi, '{timestamp}')
    .replace(/\b(job|run|record|request|order|outbox)[-_ ]?id\s*[:=#]?\s*[\w-]+/gi, '$1Id={id}')
    .replace(/\b\d{6,}\b/g, '{number}')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .slice(0, 300)
}

/** Builds a stable issue identity without raw or dynamic operational values. */
export function buildAlertFingerprint(event: BackendAlertEvent): string {
  return [
    config.env.LARK_ALERT_ENVIRONMENT,
    'backend',
    event.code,
    event.queueName || event.domain || event.dependency || event.operation || 'BACKEND',
    event.companyRole || '',
    event.errorCode,
    normalizeErrorTemplate(event.errorMessage),
  ].join(':')
}

/** Builds a sanitized Lark interactive card without raw BC or job payloads. */
export function buildLarkPayload(
  event: BackendAlertEvent
): Record<string, unknown> {
  const summaryLines = [
    'Severity: HIGH',
    `Environment: ${sanitizeAlertText(config.env.LARK_ALERT_ENVIRONMENT)}`,
    `Event: ${sanitizeAlertText(event.code)}`,
    'Service: backend',
    event.queueName ? `Queue: ${sanitizeAlertText(event.queueName)}` : '',
    event.domain ? `Domain: ${sanitizeAlertText(event.domain)}` : '',
    event.runId ? `Run ID: ${sanitizeAlertText(event.runId)}` : '',
    event.operation ? `Operation: ${sanitizeAlertText(event.operation)}` : '',
    event.companyRole ? `Company Role: ${sanitizeAlertText(event.companyRole)}` : '',
    event.dependency ? `Dependency: ${sanitizeAlertText(event.dependency)}` : '',
    `Error Code: ${sanitizeAlertText(event.errorCode)}`,
  ].filter(Boolean)

  const elements: Array<Record<string, unknown>> = []
  if (config.env.LARK_ALERT_MENTION_ALL_ENABLED) {
    elements.push({
      tag: 'div',
      text: { tag: 'lark_md', content: '<at id=all></at>' },
    })
  }

  elements.push(
    {
      tag: 'div',
      text: { tag: 'plain_text', content: summaryLines.join('\n') },
    },
    {
      tag: 'div',
      text: {
        tag: 'plain_text',
        content: `Error: ${sanitizeAlertText(event.errorMessage, MAX_ERROR_MESSAGE_LENGTH)}`,
      },
    },
    {
      tag: 'note',
      elements: [
        { tag: 'plain_text', content: formatAlertOccurredAt(event.occurredAt) },
      ],
    }
  )

  const logCenterUrl = event.runId ? buildLogCenterUrl(event.runId) : undefined
  if (logCenterUrl) {
    elements.push({
      tag: 'action',
      actions: [
        {
          tag: 'button',
          type: 'primary',
          text: { tag: 'plain_text', content: 'Open BC Integration Logs' },
          url: logCenterUrl,
        },
      ],
    })
  }

  const payload: Record<string, unknown> = {
    msg_type: 'interactive',
    card: {
      config: { wide_screen_mode: true },
      header: {
        template: 'red',
        title: {
          tag: 'plain_text',
          content: `[${sanitizeAlertText(config.env.LARK_ALERT_ENVIRONMENT).toUpperCase()}] ${sanitizeAlertText(event.title)}`,
        },
      },
      elements,
    },
  }

  if (config.env.LARK_ALERT_SIGNING_SECRET) {
    const timestamp = Math.floor(Date.now() / 1000).toString()
    payload.timestamp = timestamp
    payload.sign = createSignature(timestamp, config.env.LARK_ALERT_SIGNING_SECRET)
  }

  return payload
}

/** Returns whether a webhook failure is transient enough for one bounded retry. */
export function isRetryableDeliveryError(error: unknown): boolean {
  if (error instanceof LarkWebhookRejectedError) return false
  if (!axios.isAxiosError(error)) return false
  if (!error.response) return true

  return error.response.status === 429 || error.response.status >= 500
}

/** Applies the fixed delay before the single bounded webhook retry. */
function waitForRetry(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 250))
}

/** Delivers one Lark card and returns false after a terminal transport failure. */
async function deliverLarkAlert(event: BackendAlertEvent): Promise<boolean> {
  const payload = buildLarkPayload(event)

  // Step 1: attempt immediate delivery and retry only once for transient transport failures.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await axios.post<LarkWebhookResponse>(
        config.env.LARK_ALERT_WEBHOOK_URL,
        payload,
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: config.env.LARK_ALERT_TIMEOUT_MS,
        }
      )

      if (response.data.code !== 0) {
        // HTTP 200 may still contain a Lark business-level rejection code.
        throw new LarkWebhookRejectedError(
          `Lark webhook rejected alert with code ${response.data.code ?? 'unknown'}`
        )
      }

      logger.info('[LarkAlert] Notification sent successfully', {
        context: 'BC.LarkAlert.Send',
        code: event.code,
        queueName: event.queueName,
        operation: event.operation,
        runId: event.runId,
      })
      return true
    } catch (error) {
      if (attempt === 0 && isRetryableDeliveryError(error)) {
        await waitForRetry()
        continue
      }

      logger.error('[LarkAlert] Failed to send notification', {
        context: 'BC.LarkAlert.Send',
        code: event.code,
        queueName: event.queueName,
        operation: event.operation,
        runId: event.runId,
        statusCode: axios.isAxiosError(error) ? error.response?.status : undefined,
        failureType: axios.isAxiosError(error)
          ? error.code || 'axios_error'
          : error instanceof Error
            ? error.name
            : 'unknown_error',
      })
      return false
    }
  }

  return false
}

/** Applies shared backend alert policy before bounded Lark delivery. */
async function sendBackendAlert(event: BackendAlertEvent): Promise<void> {
  // Step 1: fail open when alerting is disabled or incompletely configured.
  if (!config.env.LARK_ALERT_ENABLED) return

  if (!config.env.LARK_ALERT_WEBHOOK_URL) {
    if (!hasLoggedMissingWebhook) {
      hasLoggedMissingWebhook = true
      logger.warn('[LarkAlert] Delivery enabled but webhook URL is missing', {
        context: 'BC.LarkAlert.Configuration',
      })
    }
    return
  }

  // Step 2: suppress equivalent issues across backend replicas during the cooldown.
  const fingerprint = buildAlertFingerprint(event)
  const shouldSend = await claimAlertCooldown({
    fingerprint,
    ttlSeconds: config.env.LARK_ALERT_COOLDOWN_SECONDS,
  })
  if (!shouldSend) return

  // Step 3: apply a service-wide cap after deduplication to contain alert storms.
  const hasRateLimitSlot = await claimAlertRateLimit({
    scope: `backend:${config.env.LARK_ALERT_ENVIRONMENT}`,
    limit: config.env.LARK_ALERT_RATE_LIMIT_PER_MINUTE,
    windowSeconds: ALERT_RATE_LIMIT_WINDOW_SECONDS,
  })
  if (!hasRateLimitSlot) return

  // Step 4: release the cooldown only when delivery fails so a later event can retry.
  let delivered = false
  try {
    delivered = await deliverLarkAlert(event)
  } finally {
    if (!delivered) await releaseAlertCooldown({ fingerprint })
  }
}

/** Maps a persisted enqueue failure into the shared backend alert contract. */
export async function sendBcQueueEnqueueFailedAlert(
  params: BcQueueEnqueueFailedAlert
): Promise<void> {
  await sendBackendAlert({
    code: BC_QUEUE_ENQUEUE_FAILED_EVENT,
    title: 'BC Integration Alert',
    queueName: params.queueName,
    domain: params.domain,
    runId: params.runId,
    errorCode: params.errorCode,
    errorMessage: params.errorMessage,
    occurredAt: new Date(),
  })
}

/** Maps a final direct BC or dependency failure into the shared alert contract. */
export async function sendBackendBcRequestFailedAlert(
  params: BackendBcRequestFailedAlert
): Promise<void> {
  const dependencyFailure = Boolean(params.dependency)
  await sendBackendAlert({
    code: dependencyFailure ? BACKEND_DEPENDENCY_FAILED_EVENT : BACKEND_BC_REQUEST_FAILED_EVENT,
    title: dependencyFailure ? 'Backend Dependency Alert' : 'BC Request Alert',
    operation: params.operation,
    companyRole: params.companyRole,
    dependency: params.dependency,
    errorCode: params.errorCode,
    errorMessage: params.errorMessage,
    occurredAt: new Date(),
  })
}
