import { PROJECT } from '../constants/AppConstants'
import type { ProjectBsoStatusType } from '../constants/AppConstants'

export type ProjectBsoStatusNormalizationResult =
    | {
        ok: true
        value: ProjectBsoStatusType
    }
    | {
        ok: false
        value: string | null
    }

/**
 * Converts BC/raw/user-facing BSO status text into the EO canonical enum.
 */
export function normalizeProjectBsoStatus(value: unknown): ProjectBsoStatusNormalizationResult {
    if (typeof value !== 'string') {
        return { ok: false, value: null }
    }

    const normalized = value.trim()
    const comparable = normalized.toLowerCase().replace(/[\s_-]+/g, '')
    if (comparable === 'inprogress') {
        return { ok: true, value: PROJECT.BSO_STATUS.IN_PROGRESS }
    }

    if (comparable === 'completed' || comparable === 'complete') {
        return { ok: true, value: PROJECT.BSO_STATUS.COMPLETED }
    }

    return { ok: false, value: normalized || null }
}

/**
 * Returns true only for Projects that may still receive new transactions.
 */
export function isProjectBsoOrderable(value: unknown): boolean {
    const normalized = normalizeProjectBsoStatus(value)
    return normalized.ok && normalized.value === PROJECT.BSO_STATUS.IN_PROGRESS
}

/**
 * Returns true when a Project is backed by a completed BC BSO.
 */
export function isProjectBsoCompleted(value: unknown): boolean {
    const normalized = normalizeProjectBsoStatus(value)
    return normalized.ok && normalized.value === PROJECT.BSO_STATUS.COMPLETED
}
