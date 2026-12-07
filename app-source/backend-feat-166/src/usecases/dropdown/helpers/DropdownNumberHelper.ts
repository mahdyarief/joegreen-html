/** Normalize database numbers, including DECIMAL strings, without turning missing values into zero. */
export function toNumberOrNull(value: string | number | null | undefined): number | null {
    if (value == null || (typeof value === 'string' && value.trim() === '')) return null
    const number = Number(value)
    return Number.isFinite(number) ? number : null
}
