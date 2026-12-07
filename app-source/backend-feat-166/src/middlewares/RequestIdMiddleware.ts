import { Request, Response, NextFunction } from 'express'
import crypto from 'crypto'
import { trace, context } from '@opentelemetry/api'

/**
 * Request ID Middleware
 * 
 * Generates or accepts a unique request ID for tracing requests across logs.
 * Priority:
 * 1. Accept existing ID from 'X-Request-ID' header (from upstream proxy/load balancer)
 * 2. Use OTEL TraceId if available (auto-linked across all layers!)
 * 3. Generate new UUID v4 as fallback
 * 
 * Using OTEL TraceId means the request ID is automatically linked from
 * HTTP layer through to all services, database calls, and logs.
 */
export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    // 1. Accept existing ID from upstream
    let requestId = req.headers['x-request-id'] as string | undefined

    // 2. Use OTEL TraceId if available (auto-linked!)
    if (!requestId) {
        const span = trace.getSpan(context.active())
        if (span) {
            requestId = span.spanContext().traceId
        }
    }

    // 3. Fallback to random UUID
    if (!requestId) {
        requestId = crypto.randomUUID()
    }

    // Attach to request object
    req.id = requestId

    // Set response header for client tracing
    res.setHeader('X-Request-ID', requestId)

    next()
}
