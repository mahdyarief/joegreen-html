/**
 * Backward-compatible wrapper.
 * New source of truth lives in src/constants/permissions/*
 */
import { PERMISSION } from './AppConstants'
import {
    PERMISSION_CODE,
    PERMISSION_REGISTRY,
    PermissionRegistryItem,
} from './permissions'

export const PERMISSION_AUDIENCE = PERMISSION.AUDIENCE

export type PermissionAudienceType =
    typeof PERMISSION_AUDIENCE[keyof typeof PERMISSION_AUDIENCE]

export type { PermissionRegistryItem }
export { PERMISSION_REGISTRY, PERMISSION_CODE }
