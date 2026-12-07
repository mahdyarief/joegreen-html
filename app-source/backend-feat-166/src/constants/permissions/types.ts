import { v5 as uuidv5 } from 'uuid'
import { PermissionAudienceType } from '../AppConstants'

// Fixed namespace to generate deterministic IDs from permission code.
const PERMISSION_NAMESPACE = '3bbf1e54-1f90-4a62-8d9c-1a7ea61fb321'

export interface PermissionRegistryItem {
    id: string
    code: string
    name: string
    description: string
    audience: PermissionAudienceType
    path: string[]
    implies: string[]
}

export type PermissionRegistryInput = Omit<PermissionRegistryItem, 'id' | 'implies'> & {
    implies?: string[]
}

export const createPermission = (input: PermissionRegistryInput): PermissionRegistryItem => ({
    id: uuidv5(input.code, PERMISSION_NAMESPACE),
    implies: input.implies ?? [],
    ...input,
})
