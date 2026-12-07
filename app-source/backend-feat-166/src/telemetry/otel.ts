/**
 * Bootstrap OpenTelemetry tracing & logging.
 */
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-proto'
import {
    NodeSDK,
    api,
    resources,
    tracing,
    logs,
} from '@opentelemetry/sdk-node'
import {
    ATTR_SERVICE_NAME,
    ATTR_SERVICE_VERSION,
} from '@opentelemetry/semantic-conventions'
import type { IncomingMessage } from 'http'

import config from '../config/AllConfig'

const { APP_ENV, OTEL_ENABLED, OTEL_ENDPOINT, OTEL_DIAG_ENABLED, OTEL_SERVICE_NAME, OTEL_SAMPLER_RATIO, LOGGER_MODE, GCP_PROJECT_ID } = config.env
const { APP_NAME, APP_VERSION } = config.const

const isOtelEnabled = OTEL_ENABLED
const exporterEndpointRaw = OTEL_ENDPOINT
const isDiagEnabled = OTEL_DIAG_ENABLED
// Mode logging ditentukan oleh Env.logger.mode:
// - 'collector': log dikirim via OTLP ke collector (mode ini cocok bila collector siap menerima log).
// - 'console': log dicetak ke stdout dan dibaca Cloud Logging; instrumentation hanya menyisipkan metadata trace.
const isCollectorLogMode = LOGGER_MODE === 'collector'
const gcpProjectId = GCP_PROJECT_ID

const ATTR_DEPLOYMENT_ENVIRONMENT_NAME = 'deployment.environment.name'

/**
 * Ignore health probe endpoints to reduce noise in traces.
 */
const shouldIgnoreIncomingRequest = (request: IncomingMessage) => {
    const url = request.url || ''
    if (
        url === '/' ||
        url === '/healthz' ||
        url === '/readyz' ||
        url === '/version'
    ) {
        return true
    }

    if (url === '/v1' || url.startsWith('/v1/')) {
        return false
    }

    return true
}

/**
 * Get sampler ratio from env, clamped between 0 and 1.
 */
const getSamplerRatio = () => {
    const ratio = OTEL_SAMPLER_RATIO ?? 0.1
    return Math.min(Math.max(ratio, 0), 1)
}

let sdk: NodeSDK | undefined

// Endpoint OTLP; jika kosong, tracing akan dilewati (graceful degrade).
// BISA dimatikan juga dengan ENV OTEL_SDK_DISABLED
if (!isOtelEnabled || !exporterEndpointRaw) {
    api.diag.setLogger(new api.DiagConsoleLogger(), api.DiagLogLevel.NONE)
} else {
    // Optional diagnostic logs, enabled only when OTEL_DIAG_ENABLED=true.
    if (isDiagEnabled) {
        api.diag.setLogger(new api.DiagConsoleLogger(), api.DiagLogLevel.INFO)
    } else {
        api.diag.setLogger(new api.DiagConsoleLogger(), api.DiagLogLevel.ERROR)
    }
    // Configure OTLP trace exporter
    const traceExporter = new OTLPTraceExporter({
        url: `${exporterEndpointRaw.replace(/\/$/, '')}/v1/traces`,
    })

    const serviceName = OTEL_SERVICE_NAME || APP_NAME
    const serviceVersion = APP_VERSION
    const environmentName = APP_ENV

    // Create resource with service metadata
    const resource = resources.resourceFromAttributes({
        [ATTR_SERVICE_NAME]: serviceName,
        [ATTR_SERVICE_VERSION]: serviceVersion,
        [ATTR_DEPLOYMENT_ENVIRONMENT_NAME]: environmentName,
    })

    const logRecordProcessors: logs.LogRecordProcessor[] = []

    // Configure log exporter if in collector mode
    if (isCollectorLogMode) {
        const logExporter = new OTLPLogExporter({
            url: `${exporterEndpointRaw.replace(/\/$/, '')}/v1/logs`,
        })

        logRecordProcessors.push(
            new logs.BatchLogRecordProcessor(logExporter, {
                // Kirim log setiap ~2 detik; bila collector tidak merespon dalam 5 detik, batch dibatalkan.
                scheduledDelayMillis: 2000,
                exportTimeoutMillis: 5000,
            })
        )
    }

    // Configure auto-instrumentations
    const instrumentations = getNodeAutoInstrumentations({
        '@opentelemetry/instrumentation-http': {
            enabled: true,
            ignoreIncomingRequestHook: shouldIgnoreIncomingRequest,
        },
        '@opentelemetry/instrumentation-express': { enabled: true },
        '@opentelemetry/instrumentation-mysql2': { enabled: true },
        // optional
        '@opentelemetry/instrumentation-mongoose': { enabled: false },
        '@opentelemetry/instrumentation-ioredis': { enabled: false },
        '@opentelemetry/instrumentation-mongodb': { enabled: false },
        '@opentelemetry/instrumentation-undici': { enabled: false },
        '@opentelemetry/instrumentation-winston': {
            enabled: true,
            disableLogSending: !isCollectorLogMode,
            /**
             * Mode console: log stdout perlu disambungkan ke trace Cloud Logging.
             * logHook menyuntikkan label (trace/span) yang diharapkan.
             * Mode collector sudah otomatis mengirim log ke OTEL SDK, jadi hook bisa dilewati.
             */
            logHook: (span, record) => {
                if (isCollectorLogMode) return

                const spanContext = span?.spanContext()
                if (!spanContext || !gcpProjectId) return

                record['logging.googleapis.com/trace'] =
                    `projects/${gcpProjectId}/traces/${spanContext.traceId}`
                record['logging.googleapis.com/spanId'] = spanContext.spanId
                record['logging.googleapis.com/trace_sampled'] =
                    (spanContext.traceFlags ?? 0) === 1
                record['resource.service.name'] = serviceName
                record['service.version'] = serviceVersion
                record.env = environmentName
            },
        },
        '@opentelemetry/instrumentation-generic-pool': { enabled: false },
        //
        '@opentelemetry/instrumentation-amqplib': { enabled: false },
        '@opentelemetry/instrumentation-aws-lambda': { enabled: false },
        '@opentelemetry/instrumentation-aws-sdk': { enabled: false },
        '@opentelemetry/instrumentation-bunyan': { enabled: false },
        '@opentelemetry/instrumentation-cassandra-driver': { enabled: false },
        '@opentelemetry/instrumentation-connect': { enabled: false },
        '@opentelemetry/instrumentation-cucumber': { enabled: false },
        '@opentelemetry/instrumentation-dataloader': { enabled: false },
        '@opentelemetry/instrumentation-dns': { enabled: false },
        // '@opentelemetry/instrumentation-express': { enabled: false },
        '@opentelemetry/instrumentation-fastify': { enabled: false },
        '@opentelemetry/instrumentation-fs': { enabled: false },
        // '@opentelemetry/instrumentation-generic-pool': { enabled: false },
        '@opentelemetry/instrumentation-graphql': { enabled: false },
        '@opentelemetry/instrumentation-grpc': { enabled: false },
        '@opentelemetry/instrumentation-hapi': { enabled: false },
        // '@opentelemetry/instrumentation-http': { enabled: false },
        // '@opentelemetry/instrumentation-ioredis': { enabled: false },
        '@opentelemetry/instrumentation-kafkajs': { enabled: false },
        '@opentelemetry/instrumentation-knex': { enabled: false },
        '@opentelemetry/instrumentation-koa': { enabled: false },
        '@opentelemetry/instrumentation-lru-memoizer': { enabled: false },
        '@opentelemetry/instrumentation-memcached': { enabled: false },
        // '@opentelemetry/instrumentation-mongodb': { enabled: false },
        // '@opentelemetry/instrumentation-mongoose': { enabled: false },
        // '@opentelemetry/instrumentation-mysql2': { enabled: false },
        '@opentelemetry/instrumentation-mysql': { enabled: false },
        '@opentelemetry/instrumentation-nestjs-core': { enabled: false },
        '@opentelemetry/instrumentation-net': { enabled: false },
        '@opentelemetry/instrumentation-oracledb': { enabled: false },
        '@opentelemetry/instrumentation-pg': { enabled: false },
        '@opentelemetry/instrumentation-pino': { enabled: false },
        '@opentelemetry/instrumentation-redis': { enabled: false },
        '@opentelemetry/instrumentation-restify': { enabled: false },
        '@opentelemetry/instrumentation-router': { enabled: false },
        '@opentelemetry/instrumentation-runtime-node': { enabled: false },
        '@opentelemetry/instrumentation-socket.io': { enabled: false },
        '@opentelemetry/instrumentation-tedious': { enabled: false },
        // '@opentelemetry/instrumentation-undici': { enabled: false },
        // '@opentelemetry/instrumentation-winston': { enabled: false },
    })

    // console.log(
    //   'Enabled instrumentations:',
    //   instrumentations.map((i) => i.instrumentationName)
    // )

    sdk = new NodeSDK({
        resource,
        traceExporter,
        sampler: new tracing.ParentBasedSampler({
            root: new tracing.TraceIdRatioBasedSampler(getSamplerRatio()),
        }),
        instrumentations,
        logRecordProcessors,
        // autoDetectResources: false,
        // mergeResourceWithDefaults: false,
        // metricReaders,
    })

    // Start the SDK
    try {
        sdk.start()
        api.diag.info(
            'OpenTelemetry automatic instrumentation started successfully'
        )
    } catch (error) {
        api.diag.error('OpenTelemetry SDK start failed:', error)
    }
}

// Export sdk for centralized shutdown handling in app.ts
export { sdk }
