import winston from 'winston'
import config from '../config/AllConfig'

// Catatan: Paket @opentelemetry/winston-transport tetap perlu di-install
// karena instrumentation-winston menggunakannya di balik layar meski kita tidak import langsung.

/**
 * Interface for the structured log context.
 * Format: Domain.Resource.Action.Status
 * Example: 'App.User.Create.Success'
 */
export interface LogContext {
    context?: string
}

/**
 * Maps Winston levels to Google Cloud Logging severities.
 */
const severityMap: Record<string, string> = {
    error: 'ERROR',
    warn: 'WARNING',
    warning: 'WARNING',
    info: 'INFO',
    notice: 'NOTICE',
    http: 'NOTICE',
    verbose: 'DEBUG',
    debug: 'DEBUG',
    silly: 'DEFAULT',
}

/**
 * Builds the console formatter.
 * - JSON output (default) is consumed directly by Cloud Logging.
 * - Pretty mode adds colors & formatting for local development readability.
 */
const buildConsoleFormat = () => {
    const { LOGGER_PRETTY } = config.env

    const jsonFormatter = winston.format.printf(
        ({ timestamp, level, message, severity, ...meta }) =>
            JSON.stringify({
                severity: severity || level?.toUpperCase(),
                message,
                timestamp,
                ...meta,
            })
    )

    if (!LOGGER_PRETTY) {
        return winston.format.combine(jsonFormatter)
    }

    const prettyFormatter = winston.format.printf(
        ({ timestamp, level, message, stack, ...meta }) => {
            const base = `${timestamp} ${level}: ${message}`
            const metaPayload = { ...meta }

            if (stack && !metaPayload.stack) {
                metaPayload.stack = stack
            }

            const hasMeta = Object.keys(metaPayload).length > 0
            const metaString = hasMeta ? ` ${JSON.stringify(metaPayload)}` : ''

            return `${base}${metaString}`
        }
    )

    return winston.format.combine(
        winston.format.colorize({ all: true }),
        prettyFormatter
    )
}

/**
 * Ensures every log entry has a severity compatible with Cloud Logging.
 */
const enrichLogRecord = winston.format((info) => {
    if (!info.severity) {
        const levelKey = info.level ? info.level.toLowerCase() : ''
        info.severity = severityMap[levelKey] || 'DEFAULT'
    }

    return info
})

/**
 * Parses the `context` field (e.g. "App.User.Create.Success")
 * into discrete fields (domain, resource, action, status) and prepends
 * the context to the message.
 */
const parseContext = winston.format((info) => {
    const { context } = info

    if (typeof context === 'string') {
        const [domain, resource, action, status] = context.split('.')
        if (domain) info.domain = domain
        if (resource) info.resource = resource
        if (action) info.action = action
        if (status) info.status = status

        // Prepend context to message for readability
        info.message = `${context}: ${info.message}`
    }

    return info
})

/**
 * Configures transports based on log mode:
 * - console: write to stdout so Cloud Run / Cloud Logging collects it.
 * - collector: rely on @opentelemetry/instrumentation-winston which
 *   forwards records to the OTEL SDK. We intentionally do NOT add
 *   OpenTelemetryTransportV3 because the instrumentation already covers
 *   OTLP log export.
 */
const transports: winston.transport[] = []
const { LOGGER_MODE } = config.env

if (LOGGER_MODE === 'console') {
    transports.push(
        new winston.transports.Console({
            handleExceptions: true,
            handleRejections: true,
        })
    )
}

const logger = winston.createLogger({
    level: config.env.LOGGER_LEVEL,
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        enrichLogRecord(),
        // parseContext(), // Add context parsing here
        buildConsoleFormat()
    ),
    transports,
    exitOnError: false,
})

/**
* General Error Logger
*/
export function logError(prefix: string, functionName: string, error: any) {
    const statusCode = error.response?.status || 0
    const method = error.config?.method?.toUpperCase() || 'METHOD_NOT_AVAILABLE'
    const url = error.config?.url || 'URL_NOT_AVAILABLE'
    const errorMessage =
        (error.response?.data as any)?.message ||
        error.message ||
        'Kesalahan tidak diketahui'

    // Clean up prefix and functionName to ensure dot notation
    const context = `${prefix}.${functionName}.Error`

    logger.error(`${statusCode} - ${errorMessage}`, {
        context,
        http: {
            method,
            url,
            statusCode,
        },
        // We can keep the original error object for deep debugging if needed, or omit it to save space
        // error,
    })

    return {
        statusCode,
        errorMessage,
    }
}


export default logger
