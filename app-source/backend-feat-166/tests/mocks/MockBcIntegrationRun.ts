import { vi } from 'vitest'

type MockRunOptions = {
    id?: number | string
    activeRun?: unknown
}

/**
 * Install the minimal DB_PRIMARY shape used by BC integration enqueue unit
 * tests. Keep this mock centralized so run-level Log Center setup does not get
 * copy-pasted across every queue enqueue test.
 */
export function installMockBcIntegrationRunDb(options: MockRunOptions = {}) {
    const id = options.id ?? 1
    const BcIntegrationRun = {
        findOne: vi.fn().mockResolvedValue(options.activeRun ?? null),
        create: vi.fn().mockResolvedValue({ id }),
        update: vi.fn().mockResolvedValue([1]),
    }

    ;(global as any).DB_PRIMARY = {
        ...(global as any).DB_PRIMARY,
        BcIntegrationRun,
    }

    return BcIntegrationRun
}
