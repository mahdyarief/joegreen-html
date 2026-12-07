import { COMMON_CODE, COMMON_GROUPS, COMMON_PERMISSIONS } from './common'
import { INVENTORY_CODE, INVENTORY_GROUPS, INVENTORY_PERMISSIONS } from './inventory'
import { MASTER_DATA_CODE, MASTER_DATA_GROUPS, MASTER_DATA_PERMISSIONS } from './masterData'
import { ORDER_CODE, ORDER_GROUPS, ORDER_PERMISSIONS } from './order'
import { REPORT_CODE, REPORT_GROUPS, REPORT_PERMISSIONS } from './reports'
import { SETTINGS_CODE, SETTINGS_GROUPS, SETTINGS_PERMISSIONS } from './settings'
import { PermissionRegistryItem } from './types'

const assertRegistry = (registry: PermissionRegistryItem[]) => {
    const ids = new Set<string>()
    const codes = new Set<string>()

    for (const item of registry) {
        if (ids.has(item.id)) {
            throw new Error(`Duplicate permission id found: ${item.id}`)
        }
        if (codes.has(item.code)) {
            throw new Error(`Duplicate permission code found: ${item.code}`)
        }
        if (!Array.isArray(item.path) || item.path.length === 0) {
            throw new Error(`Invalid permission path for code: ${item.code}`)
        }
        ids.add(item.id)
        codes.add(item.code)
    }

    for (const item of registry) {
        if (!Array.isArray(item.implies)) {
            throw new Error(`Invalid permission implies for code: ${item.code}`)
        }
        for (const impliedCode of item.implies) {
            if (!codes.has(impliedCode)) {
                throw new Error(`Permission implies references unknown code: ${item.code} -> ${impliedCode}`)
            }
        }
    }
}

export const PERMISSION_REGISTRY: PermissionRegistryItem[] = [
    ...COMMON_PERMISSIONS,
    ...ORDER_PERMISSIONS,
    ...INVENTORY_PERMISSIONS,
    ...REPORT_PERMISSIONS,
    ...SETTINGS_PERMISSIONS,
    ...MASTER_DATA_PERMISSIONS,
]

assertRegistry(PERMISSION_REGISTRY)

export const PERMISSION_CODE = {
    COMMON: COMMON_CODE,
    ORDER: ORDER_CODE,
    INVENTORY: INVENTORY_CODE,
    REPORTS: REPORT_CODE,
    SETTINGS: SETTINGS_CODE,
    MASTER_DATA: MASTER_DATA_CODE,
} as const

export type { PermissionRegistryItem, PermissionRegistryInput } from './types'
export { createPermission } from './types'
export {
    COMMON_PERMISSIONS,
    COMMON_GROUPS,
    COMMON_CODE,
    ORDER_PERMISSIONS,
    ORDER_GROUPS,
    ORDER_CODE,
    INVENTORY_PERMISSIONS,
    INVENTORY_GROUPS,
    INVENTORY_CODE,
    REPORT_PERMISSIONS,
    REPORT_GROUPS,
    REPORT_CODE,
    SETTINGS_PERMISSIONS,
    SETTINGS_GROUPS,
    SETTINGS_CODE,
    MASTER_DATA_PERMISSIONS,
    MASTER_DATA_GROUPS,
    MASTER_DATA_CODE,
}
