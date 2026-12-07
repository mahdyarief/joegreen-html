/**
 * MockRedisCache - In-memory fake Redis client for unit tests.
 *
 * Simulates Redis GET, SET, DEL, SADD, SMEMBERS, EXPIRE, and pipeline
 * using plain Maps. No real Redis connection needed.
 */

interface MockPipelineCommand {
    cmd: string
    args: any[]
}

function createMockRedisClient() {
    const store = new Map<string, string>()
    const sets = new Map<string, Set<string>>()
    const ttls = new Map<string, NodeJS.Timeout>()

    const client = {
        status: 'ready',

        // --- Basic operations ---

        get: async (key: string): Promise<string | null> => {
            return store.get(key) ?? null
        },

        set: async (key: string, value: string, ...args: any[]): Promise<'OK' | null> => {
            if (args.includes('NX') && store.has(key)) return null

            store.set(key, value)

            // Handle EX ttl: set(key, val, 'EX', seconds)
            if (args[0] === 'EX' && typeof args[1] === 'number') {
                // Clear existing timeout if any
                const existing = ttls.get(key)
                if (existing) clearTimeout(existing)

                const timeout = setTimeout(() => {
                    store.delete(key)
                    ttls.delete(key)
                }, args[1] * 1000)
                // Prevent timeout from keeping process alive
                timeout.unref()
                ttls.set(key, timeout)
            }

            return 'OK'
        },

        /** Simulates the atomic INCR + first-use EXPIRE script used by AppRedis. */
        eval: async (_script: string, _keyCount: number, key: string, ttlSeconds: number) => {
            const current = Number(store.get(key) || 0) + 1
            store.set(key, String(current))

            if (current === 1) {
                const timeout = setTimeout(() => {
                    store.delete(key)
                    ttls.delete(key)
                }, ttlSeconds * 1000)
                timeout.unref()
                ttls.set(key, timeout)
            }

            return current
        },

        del: async (...keys: string[]): Promise<number> => {
            let count = 0
            for (const key of keys) {
                if (store.delete(key)) count++
                if (sets.delete(key)) count++
                const t = ttls.get(key)
                if (t) { clearTimeout(t); ttls.delete(key) }
            }
            return count
        },

        // --- Set operations ---

        sadd: async (key: string, ...members: string[]): Promise<number> => {
            let set = sets.get(key)
            if (!set) {
                set = new Set()
                sets.set(key, set)
            }
            let added = 0
            for (const m of members) {
                if (!set.has(m)) { set.add(m); added++ }
            }
            return added
        },

        smembers: async (key: string): Promise<string[]> => {
            const set = sets.get(key)
            return set ? Array.from(set) : []
        },

        expire: async (_key: string, _seconds: number): Promise<number> => {
            // No-op for mock (TTL already handled by set with EX)
            return 1
        },

        exists: async (key: string): Promise<number> => {
            return store.has(key) || sets.has(key) ? 1 : 0
        },

        keys: async (pattern: string): Promise<string[]> => {
            const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$')
            const allKeys = [...store.keys(), ...sets.keys()]
            return allKeys.filter((k) => regex.test(k))
        },

        scan: async (_cursor: string, _match: 'MATCH', pattern: string): Promise<[string, string[]]> => {
            const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$')
            const allKeys = [...store.keys(), ...sets.keys()]
            return ['0', allKeys.filter((k) => regex.test(k))]
        },

        // --- Pipeline ---

        pipeline: () => {
            const commands: MockPipelineCommand[] = []

            const pipe = {
                set: (key: string, value: string, ...args: any[]) => {
                    commands.push({ cmd: 'set', args: [key, value, ...args] })
                    return pipe
                },
                del: (key: string) => {
                    commands.push({ cmd: 'del', args: [key] })
                    return pipe
                },
                sadd: (key: string, member: string) => {
                    commands.push({ cmd: 'sadd', args: [key, member] })
                    return pipe
                },
                smembers: (key: string) => {
                    commands.push({ cmd: 'smembers', args: [key] })
                    return pipe
                },
                expire: (key: string, seconds: number) => {
                    commands.push({ cmd: 'expire', args: [key, seconds] })
                    return pipe
                },

                exec: async (): Promise<[Error | null, any][]> => {
                    const results: [Error | null, any][] = []
                    for (const { cmd, args } of commands) {
                        try {
                            const result = await (client as any)[cmd](...args)
                            results.push([null, result])
                        } catch (err) {
                            results.push([err as Error, null])
                        }
                    }
                    commands.length = 0
                    return results
                },
            }

            return pipe
        },

        // --- Cleanup (for test teardown) ---

        _reset: () => {
            store.clear()
            sets.clear()
            for (const t of ttls.values()) clearTimeout(t)
            ttls.clear()
        },
    }

    return client
}

export const mockRedisClient = createMockRedisClient()

/**
 * Mock RedisManager module — drop-in replacement for vi.mock().
 *
 * Usage in tests:
 *   vi.mock('../../src/helpers/redis/RedisManager', () => mockRedisManagerFactory)
 */
export const mockRedisManagerFactory = {
    default: {
        getClient: () => mockRedisClient,
        quit: async () => { },
    },
}
