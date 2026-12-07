import { PERMISSION } from '../AppConstants'
import { createPermission, PermissionRegistryItem } from './types'

export const COMMON_CODE = {
    SYSTEM: {
        // ORDER_CONFIG_READ: 'common.order_config.read',
    },
    DROPDOWN: {
        // READ: 'common.dropdown.read',
    },
} as const

export const COMMON_GROUPS = {
    SYSTEM: [
        // createPermission({
        //     code: COMMON_CODE.SYSTEM.ORDER_CONFIG_READ,
        //     name: 'Read Order Config',
        //     description: 'Read order configuration',
        //     audience: PERMISSION.AUDIENCE.BOTH,
        //     path: ['Common', 'System'],
        // }),
    ],
    DROPDOWN: [
        // createPermission({
        //     code: COMMON_CODE.DROPDOWN.READ,
        //     name: 'Read Dropdown',
        //     description: 'Read dropdown data',
        //     audience: PERMISSION.AUDIENCE.BOTH,
        //     path: ['Common', 'Dropdown'],
        // }),
    ],
} as const

export const COMMON_PERMISSIONS: PermissionRegistryItem[] = Object.values(COMMON_GROUPS).flat()
