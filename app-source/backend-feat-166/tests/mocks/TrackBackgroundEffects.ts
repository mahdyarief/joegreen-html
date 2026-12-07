import { vi } from 'vitest'
import * as safeExecute from '../../src/helpers/SafeExecute'

/** Track the real post-commit lifecycle without replacing its catch/log behavior. */
export function trackBackgroundEffects() {
    const pending: Promise<unknown>[] = []
    const original = safeExecute.fireAndForget
    const spy = vi.spyOn(safeExecute, 'fireAndForget').mockImplementation((context, work) => {
        original(context, () => {
            const result = work()
            pending.push(Promise.resolve(result))
            return result
        })
    })
    return {
        async drain() {
            // Nested effects can be scheduled while the current batch is settling.
            while (pending.length > 0) await Promise.allSettled(pending.splice(0))
        },
        restore() { spy.mockRestore() },
    }
}
