import { logError } from "../telemetry/logger"

type CatchableReturn<T> =
    T extends Promise<infer U>
    ? Promise<[Error | null, U | null]>
    : [Error | null, T | null]



/**
 * Safely executes a synchronous or asynchronous function/value
 * and returns a tuple `[error, result]` without throwing.
 *
 * This utility helps avoid explicit try/catch blocks by converting
 * errors into a structured tuple, making error handling cleaner
 * and more consistent — especially in async/await workflows.
 *
 * @template T - The type of the value or return type of the function
 * @param {(() => T) | T} fn - A function (sync or async) or a value to safely execute
 * @returns {CatchableReturn<T>}
 * - If `fn` is sync or a direct value: `[Error | null, T | null]`
 * - If `fn` returns a Promise: `Promise<[Error | null, Awaited<T> | null]>`
 *
 * @example
 * // Sync success
 * const [err, res] = safeExecute(() => 42);
 * // err = null, res = 42
 *
 * @example
 * // Sync error
 * const [err, res] = safeExecute(() => { throw new Error("Oops") });
 * // err = Error("Oops"), res = null
 *
 * @example
 * // Async success
 * const [err, res] = await safeExecute(fetchData());
 * // err = null, res = data
 *
 * @example
 * // Async error
 * const [err, res] = await safeExecute(Promise.reject(new Error("Failed")));
 * // err = Error("Failed"), res = null
 */
export function safeExecute<T>(fn: (() => T) | T): CatchableReturn<T> {
    try {
        const result = typeof fn === 'function' ? (fn as () => T)() : fn

        if (result instanceof Promise) {
            return result
                .then((data) => [null, data] as [null, Awaited<T>])
                .catch((err) => [err, null] as [Error, null]) as CatchableReturn<T>
        }

        return [null, result] as CatchableReturn<T>
    } catch (error) {
        return [error as Error, null] as CatchableReturn<T>
    }
}

/**
 * Executes a given async or sync function in a fire-and-forget manner,
 * and automatically logs any error that occurs using `logError`.
 *
 * This is useful for background tasks such as sending emails, syncing data, etc.,
 * without blocking the response lifecycle.
 *
 * @template T - The return type of the function
 * @param {string} context - Context name for logging
 * @param {() => Promise<T> | T} fn - The function to execute
 *
 * @example
 * fireAndForget('Email:Welcome', () => emailService.sendWelcome(user))
 */
export function fireAndForget<T>(
    context: string,
    fn: () => Promise<T> | T
): void {
    Promise.resolve(safeExecute(fn)).then(([err]) => {
        if (err) logError(context, fn.name || 'anonymous', err)
    })
}
