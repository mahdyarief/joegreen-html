import { Router, Request, Response } from "express"
import config from "../config/AllConfig"
import RedisManager from "../helpers/redis/RedisManager"
import { nowSg } from "../helpers/TimeHelper"

const router = Router()

/**
 * Liveness Probe - /healthz
 * Checks if the application process is running
 * Used by: Kubernetes liveness probe, load balancers
 * If fails: Container will be restarted
 */
router.get("/healthz", (req: Request, res: Response) => {
    /*
        #swagger.tags = ['Health']
        #swagger.summary = 'Liveness Probe'
        #swagger.description = 'Checks if the application process is running. Used by Kubernetes liveness probe.'
        #swagger.responses[200] = {
            description: 'Application is alive',
            schema: { status: 'ok', timestamp: '2026-01-08T00:00:00.000Z' }
        }
    */
    res.json({
        status: "ok",
        timestamp: new Date().toISOString(),
    })
})

/**
 * Readiness Probe - /readyz
 * Checks if the application is ready to receive traffic
 * Used by: Kubernetes readiness probe, load balancers
 * If fails: Traffic will be stopped but container won't restart
 */
router.get("/readyz", async (req: Request, res: Response) => {
    /*
        #swagger.tags = ['Health']
        #swagger.summary = 'Readiness Probe'
        #swagger.description = 'Checks if the application is ready to receive traffic. Includes database connectivity check.'
        #swagger.responses[200] = {
            description: 'Application is ready',
            schema: { status: 'ready', timestamp: '2026-01-08T00:00:00.000Z', checks: { database: 'connected' } }
        }
        #swagger.responses[503] = {
            description: 'Application is not ready',
            schema: { status: 'not_ready', timestamp: '2026-01-08T00:00:00.000Z', checks: { database: 'disconnected' } }
        }
    */
    const checks: Record<string, string> = {}
    let isReady = true

    // Check database connection
    try {
        await DB_PRIMARY.sequelize.authenticate()
        checks.database = "connected"
    } catch {
        checks.database = "disconnected"
        isReady = false
    }

    // Add more checks here as needed (Redis, external services, etc.)
    try {
        await RedisManager.getClient().ping()
        checks.redis = "connected"
    } catch {
        checks.redis = "disconnected"
        isReady = false
    }

    const status = isReady ? "ready" : "not_ready"
    const statusCode = isReady ? 200 : 503

    res.status(statusCode).json({
        status,
        timestamp: new Date().toISOString(),
        checks,
    })
})

/**
 * Version/Info Endpoint - /version
 * Returns build information for debugging and monitoring
 */
router.get("/version", (req: Request, res: Response) => {
    /*
        #swagger.tags = ['Health']
        #swagger.summary = 'Application Version'
        #swagger.description = 'Returns build information for debugging and monitoring.'
        #swagger.responses[200] = {
            description: 'Build information',
            schema: {
                name: 'JoeGreen',
                version: '0.0.1',
                environment: 'development',
                time: {
                    systemTimeUtc: '2026-02-06T02:30:00.000Z',
                    businessTime: 'Fri Feb 06 2026 10:30:00 GMT+0800 (Singapore Standard Time)'
                },
                build: { time: '2026-01-08T00:00:00Z', commit: 'abc123', branch: 'main' }
            }
        }
    */
    const { APP_NAME, APP_VERSION } = config.const
    const { APP_ENV, APP_INSTANCE_NAME, BUILD_TIME, GIT_COMMIT, GIT_BRANCH } = config.env

    const systemTimeUtc = new Date().toISOString()
    const businessTime = nowSg().toString()

    res.json({
        name: APP_NAME,
        appName: APP_INSTANCE_NAME,
        version: APP_VERSION,
        environment: APP_ENV,
        time: {
            systemTimeUtc,
            businessTime,
        },
        build: {
            time: BUILD_TIME,
            commit: GIT_COMMIT,
            branch: GIT_BRANCH,
        },
    })
})

export default router
