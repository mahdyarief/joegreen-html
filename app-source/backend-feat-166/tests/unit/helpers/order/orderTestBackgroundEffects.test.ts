import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { trackBackgroundEffects } from '../../../mocks/TrackBackgroundEffects'
import * as safeExecute from '../../../../src/helpers/SafeExecute'
import { logError } from '../../../../src/telemetry/logger'

// Bind dependencies to this file's mocks even when unit-module isolation is disabled.
vi.hoisted(() => vi.resetModules())
vi.mock('../../../../src/telemetry/logger', () => ({ logError: vi.fn() }))
let effects: ReturnType<typeof trackBackgroundEffects>
beforeEach(() => {
    vi.mocked(logError).mockClear()
    effects = trackBackgroundEffects()
})
afterEach(async () => {
    try { await effects.drain() } finally { effects.restore() }
})

describe('Order test background-effect tracking', () => {
    it('waits for pending work instead of letting it cross test boundaries', async () => {
        let release!: () => void
        let finished = false
        safeExecute.fireAndForget('test', async () => {
            await new Promise<void>(resolve => { release = resolve })
            finished = true
        })
        const drain = effects.drain()
        expect(finished).toBe(false)
        release()
        await drain
        expect(finished).toBe(true)
    })

    it('also drains effects scheduled by another effect', async () => {
        let finished = false
        safeExecute.fireAndForget('outer', async () => {
            await Promise.resolve()
            safeExecute.fireAndForget('inner', async () => {
                await Promise.resolve()
                finished = true
            })
        })
        await effects.drain()
        expect(finished).toBe(true)
    })

    it('preserves real catch/log behavior for rejected work', async () => {
        safeExecute.fireAndForget('failed', async () => { throw new Error('expected test failure') })
        await effects.drain()
        await vi.waitFor(() => expect(logError).toHaveBeenCalledTimes(1))
    })
})
