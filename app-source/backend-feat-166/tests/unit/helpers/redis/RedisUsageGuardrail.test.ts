import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const srcRoot = path.resolve(process.cwd(), 'src')

const allowedNamespaceFiles = new Set([
    'helpers/redis/AppRedis.ts',
    'helpers/redis/RedisKeyNamespace.ts',
    'middlewares/RateLimitMiddleware.ts',
])

const allowedRawRedisFiles = new Set([
    'app.ts',
    'helpers/redis/AppRedis.ts',
    'helpers/redis/RedisManager.ts',
    'queues/QueueManager.ts',
    'queues/MultiQueueManager.ts',
    'routes/HealthRouter.ts',
    'middlewares/RateLimitMiddleware.ts',
])

/**
 * Recursively list TypeScript source files for lightweight static guardrails.
 */
function listTypeScriptFiles(dir: string): string[] {
    const entries = fs.readdirSync(dir, { withFileTypes: true })
    const files: string[] = []

    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name)
        if (entry.isDirectory()) {
            files.push(...listTypeScriptFiles(fullPath))
            continue
        }

        if (entry.isFile() && entry.name.endsWith('.ts')) {
            files.push(fullPath)
        }
    }

    return files
}

/**
 * Normalize Windows paths so allowlists stay readable and cross-platform.
 */
function relativeSourcePath(file: string): string {
    return path.relative(srcRoot, file).split(path.sep).join('/')
}

describe('Redis app-key usage guardrail', () => {
    it('keeps namespace helpers inside approved Redis boundaries', () => {
        const offenders = listTypeScriptFiles(srcRoot)
            .map((file) => ({ file, relativePath: relativeSourcePath(file), source: fs.readFileSync(file, 'utf8') }))
            .filter(({ relativePath }) => !allowedNamespaceFiles.has(relativePath))
            .filter(({ source }) => /\bnamespaceRedis(Key|Keys|Pattern)\s*\(/.test(source))
            .map(({ relativePath }) => relativePath)

        expect(offenders).toEqual([])
    })

    it('keeps raw Redis app-key commands inside infrastructure or gateway files', () => {
        const rawCommandPattern = /RedisManager\.getClient\(\)\s*\.\s*(get|set|del|sadd|smembers|expire|scan|pipeline)\s*\(/
        const offenders = listTypeScriptFiles(srcRoot)
            .map((file) => ({ file, relativePath: relativeSourcePath(file), source: fs.readFileSync(file, 'utf8') }))
            .filter(({ relativePath }) => !allowedRawRedisFiles.has(relativePath))
            .filter(({ source }) => rawCommandPattern.test(source))
            .map(({ relativePath }) => relativePath)

        expect(offenders).toEqual([])
    })

    it('keeps RedisManager imports inside infrastructure or gateway files', () => {
        const offenders = listTypeScriptFiles(srcRoot)
            .map((file) => ({ file, relativePath: relativeSourcePath(file), source: fs.readFileSync(file, 'utf8') }))
            .filter(({ relativePath }) => !allowedRawRedisFiles.has(relativePath))
            .filter(({ source }) => /from ['"].*RedisManager['"]/.test(source))
            .map(({ relativePath }) => relativePath)

        expect(offenders).toEqual([])
    })
})
