// OpenTelemetry must be imported first for auto-instrumentation
import { sdk as otelSdk } from './telemetry/otel'
import express, { Express, Request, Response, NextFunction } from "express"
import helmet from "helmet"
import cors from "cors"
import compression from "compression"
import hpp from "hpp"
import morgan from "morgan"
import cookieParser from "cookie-parser"
import swaggerUi from "swagger-ui-express"
import swaggerDocument from "../public/api-docs.json"
import config from "./config/AllConfig"
import logger from "./telemetry/logger"
import { prototypeHelper } from "./helpers/PrototypeHelper"
import webRoutes from "./routes/web"
import v1Routes from "./routes/v1"
import healthRoutes from "./routes/HealthRouter"
import { dbHelper } from "./helpers/DbHelper"
import { requestIdMiddleware } from "./middlewares/RequestIdMiddleware"
import jsonParseErrorMiddleware from "./middlewares/JsonParseErrorMiddleware"
import { ApiError as GCSApiError } from "@google-cloud/storage"
import { S3ServiceException } from "@aws-sdk/client-s3"
import RedisManager from "./helpers/redis/RedisManager"
import { validateMailgunConfig } from "./helpers/email/MailgunClient"
import { getUniqueConstraintMessage } from "./helpers/UniqueConstraintHelper"
import { initJobs } from "./jobs"
import { globalRateLimiter } from "./middlewares/RateLimitMiddleware"

// Prototypes setup

prototypeHelper.applyAll()

// Zod locale setup (Zod 4)
import { z } from 'zod'
z.config(z.locales.en())

// DB setup

const connAndModels = dbHelper.connectAndGetModels()
// Auto generate tables/fields disabled
// connAndModels.sequelize.sync()

globalThis.DB_PRIMARY = connAndModels

// API setup

const { HOST_PORT } = config.env
const { APP_NAME, APP_VERSION } = config.const

// Fail fast on missing Mailgun config in production
if (config.env.IS_PRODUCTION) {
  validateMailgunConfig()
}

const app: Express = express()

// Trust first proxy (e.g., Cloud Run / load balancer)
app.set('trust proxy', 1)

app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}))

// CORS configuration with whitelist
const corsOrigins = config.env.CORS_ORIGINS
const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, Postman)
    if (!origin) return callback(null, true)

    // Allow all origins if set to '*'
    if (corsOrigins === '*') return callback(null, true)

    // Check whitelist
    const whitelist = corsOrigins.split(',').map(o => o.trim())
    if (whitelist.includes(origin)) {
      callback(null, true)
    } else {
      callback(new Error(`Origin ${origin} not allowed by CORS`))
    }
  },
  credentials: true, // Allow cookies
}
app.use(cors(corsOptions))

// Compression middleware
app.use(compression({
  level: 6, // Medium compression (0-9), balanced CPU/ratio
  threshold: 1024, // Only compress if response > 1KB
  filter: (req, res) => {
    // Skip compression if x-no-compression header present
    if (req.headers['x-no-compression']) return false

    // Skip redirect responses (3xx)
    if (res.statusCode >= 300 && res.statusCode < 400) return false

    // Check Content-Type
    const contentType = res.getHeader('Content-Type')
    if (!contentType) return false

    // Whitelist compressible content types
    const compressibleTypes = [
      'application/json',
      'text/html',
      'text/plain',
      'text/css',
      'application/javascript',
      'application/xml',
      'image/svg+xml',
    ]

    return compressibleTypes.some((type) =>
      contentType.toString().startsWith(type)
    )
  },
}) as any)

app.use(
  express.urlencoded({
    extended: true,
  })
)
app.use(express.json({ limit: "50mb" }))
app.use(cookieParser())
app.use(hpp() as any) // Protect against HTTP Parameter Pollution
app.use(requestIdMiddleware) // Generate/accept request ID for tracing

// HTTP request logger (Morgan + Winston)
if (config.env.LOGGER_ENABLE_MORGAN) {
  const httpRequestLogger = morgan(
    (tokens: any, req: any, res: any) =>
      [
        `[${req.id}]`, // Request ID for tracing
        tokens.method(req, res),
        tokens.url(req, res),
        tokens.status(req, res),
        tokens.res(req, res, 'content-length') || '-',
        '-',
        tokens['response-time'](req, res),
        'ms',
      ].join(' '),
    {
      stream: {
        write: (message: string) => logger.info(message.trim()),
      },
    }
  )
  app.use('/v1', httpRequestLogger)
}

app.use(express.static("public"))
app.use(
  "/api-docs",
  // @ts-ignore
  swaggerUi.serve,
  swaggerUi.setup(swaggerDocument, {
    customCss: `
    .swagger-ui #operations-tag-default { display: none }
    .swagger-ui #operations-default-get_ { display: none }
    .swagger-ui #operations-default-get_v1_ { display: none }
    `,
    swaggerOptions: {
      docExpansion: "none",      // Collapse all tags by default
      defaultModelsExpandDepth: 1,
      defaultModelExpandDepth: 1,
    },
  })
)

app.set("view engine", "ejs")

app.use(healthRoutes)

app.get("/", webRoutes)

// Global rate limiter for all API routes
app.use("/v1", globalRateLimiter)

app.use("/v1", v1Routes)

// Parser failures occur before routes and must not become unexpected server errors.
app.use("/v1", jsonParseErrorMiddleware)

// Error handler for /v1 API routes
app.use(
  "/v1",
  (err: unknown, req: Request, res: Response, next: NextFunction) => {
    // Handle our custom API errors
    if (
      typeof err === "object" &&
      err !== null &&
      "isApiError" in err &&
      (err as TApiError).isApiError
    ) {
      const apiError = err as TApiError
      const response: {
        message: string
        code?: typeof apiError.code
        details?: typeof apiError.details
        errors?: typeof apiError.errors
      } = {
        message: apiError.message,
      }
      if (apiError.code) {
        response.code = apiError.code
      }
      if (apiError.details !== undefined) {
        response.details = apiError.details
      }
      if (apiError.errors) {
        response.errors = apiError.errors
      }
      res.status(apiError.num).json(response)
    }
    // Handle Sequelize UniqueConstraintError
    else if (
      typeof err === "object" &&
      err !== null &&
      "name" in err &&
      (err as Error).name === "SequelizeUniqueConstraintError"
    ) {
      const seqError = err as any

      console.log(seqError)

      // Extract value and field from error
      let value = "value"
      let field = "field"

      if (seqError.errors?.length > 0) {
        const firstError = seqError.errors[0]
        value = firstError.value || "value"
        // Extract field name from index name (e.g., "tb_note_title_IDX" -> "title")
        const indexName = firstError.path || ""

        const customMessage = getUniqueConstraintMessage(indexName)
        if (customMessage) {
          return res.status(409).json({ message: customMessage })
        }

        const match = indexName.match(/_([^_]+)_IDX$/i) || indexName.match(/^[^_]+_(.+)$/i)
        field = match ? match[1] : indexName
      }

      res.status(409).json({
        message: `${field} '${value}' already exists`,
      })
    }
    else {
      next(err)
    }
  }
)

// Global fallback error handler (catches all unhandled errors)
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  const { IS_PRODUCTION } = config.env
  const referenceId = req.id || 'unknown'

  // Log error details with requestId for tracing
  logger.error(`[ERROR] ${req.method} ${req.path}`, {
    requestId: referenceId,
    error: err instanceof Error ? err.message : err,
    stack: err instanceof Error ? err.stack : undefined,
    timestamp: new Date().toISOString(),
  })

  // Handle GCS Storage errors
  if (err instanceof GCSApiError) {
    return res.status(500).json({
      message: `Storage operation failed. Please contact administrator if the problem persists. Reference ID: ${referenceId}`,
      referenceId,
    })
  }

  // Handle S3 Storage errors
  if (err instanceof S3ServiceException) {
    return res.status(500).json({
      message: `Storage operation failed. Please contact administrator if the problem persists. Reference ID: ${referenceId}`,
      referenceId,
    })
  }

  // Send response (hide details in production, include referenceId)
  if (IS_PRODUCTION) {
    res.status(500).json({
      message: `An unexpected error occurred. Please contact administrator if the problem persists. Reference ID: ${referenceId}`,
      referenceId,
    })
  } else {
    res.status(500).json({
      message: err instanceof Error ? err.message : "Unknown error",
      referenceId,
      stack: err instanceof Error ? err.stack : undefined,
    })
  }
})

// Server setup with graceful shutdown
const server = app.listen(HOST_PORT, () => {
  logger.info(`${APP_NAME} v${APP_VERSION} server is running at http://localhost:${HOST_PORT}`)

  // Initialize scheduled jobs (idempotent, safe for multi-instance)
  initJobs()
})

// Centralized graceful shutdown handler
const gracefulShutdown = async (signal: string) => {
  logger.info(`${signal} received. Starting graceful shutdown...`)

  server.close(async () => {
    logger.info("HTTP server closed")

    try {
      // 1. Close database connections
      await DB_PRIMARY.sequelize.close()
      logger.info("Database connections closed")

      // 2. Flush OTEL spans/logs before exit
      if (otelSdk) {
        await otelSdk.shutdown()
        logger.info("OpenTelemetry shutdown complete")
      }

      // 3. Close Redis connection
      await RedisManager.quit()
      logger.info("Redis connection closed")

      process.exit(0)
    } catch (err) {
      logger.error("Error during shutdown:", err)
      process.exit(1)
    }
  })

  // Force exit if graceful shutdown takes too long (30 seconds)
  setTimeout(() => {
    logger.error("Graceful shutdown timeout. Forcing exit...")
    process.exit(1)
  }, 30000)
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"))
process.on("SIGINT", () => gracefulShutdown("SIGINT"))
