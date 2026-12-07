import { PERMISSION } from '../AppConstants'
import { createPermission, PermissionRegistryItem } from './types'

export const SETTINGS_CODE = {
    SYSTEM_SETTING: {
        READ: 'settings.system_setting.read',
        MANAGE: 'settings.system_setting.manage',
    },
    DELIVERY_BLACKOUT: {
        READ: 'settings.delivery_blackout.read',
        CREATE: 'settings.delivery_blackout.create',
        UPDATE: 'settings.delivery_blackout.update',
        DELETE: 'settings.delivery_blackout.delete',
    },
    /** Permission codes for User Guide access and internal management. */
    USER_GUIDE: {
        READ: 'settings.user_guide.read',
        CREATE: 'settings.user_guide.create',
        UPDATE: 'settings.user_guide.update',
        DELETE: 'settings.user_guide.delete',
    },
} as const

export const SETTINGS_GROUPS = {
    SYSTEM_SETTING: [
        createPermission({
            code: SETTINGS_CODE.SYSTEM_SETTING.READ,
            name: 'Read System Settings',
            description: 'View delivery calendar settings, including lead times and validation controls.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Settings', 'Delivery Calendar'],
        }),
        createPermission({
            code: SETTINGS_CODE.SYSTEM_SETTING.MANAGE,
            name: 'Manage System Setting',
            description: 'Create, update, or delete delivery calendar settings such as lead times and validation controls.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Settings', 'Delivery Calendar'],
            implies: [SETTINGS_CODE.SYSTEM_SETTING.READ],
        }),
    ],
    DELIVERY_BLACKOUT: [
        createPermission({
            code: SETTINGS_CODE.DELIVERY_BLACKOUT.READ,
            name: 'Read Delivery Blackouts',
            description: 'View delivery blackout dates when delivery cannot be scheduled.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Settings', 'Delivery Calendar'],
        }),
        createPermission({
            code: SETTINGS_CODE.DELIVERY_BLACKOUT.CREATE,
            name: 'Create Delivery Blackout',
            description: 'Add a new delivery blackout date to block delivery scheduling.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Settings', 'Delivery Calendar'],
            implies: [SETTINGS_CODE.DELIVERY_BLACKOUT.READ],
        }),
        createPermission({
            code: SETTINGS_CODE.DELIVERY_BLACKOUT.UPDATE,
            name: 'Update Delivery Blackout',
            description: 'Update an existing delivery blackout date and its details.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Settings', 'Delivery Calendar'],
            implies: [SETTINGS_CODE.DELIVERY_BLACKOUT.READ],
        }),
        createPermission({
            code: SETTINGS_CODE.DELIVERY_BLACKOUT.DELETE,
            name: 'Delete Delivery Blackout',
            description: 'Remove a delivery blackout date so delivery can be scheduled again.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Settings', 'Delivery Calendar'],
            implies: [SETTINGS_CODE.DELIVERY_BLACKOUT.READ],
        }),
    ],
    /** Permission definitions exposed under Settings > User Guide. */
    USER_GUIDE: [
        createPermission({
            code: SETTINGS_CODE.USER_GUIDE.READ,
            name: 'Read User Guides',
            description: 'View user guides and their PDF or video content.',
            audience: PERMISSION.AUDIENCE.BOTH,
            path: ['Settings', 'User Guide'],
        }),
        createPermission({
            code: SETTINGS_CODE.USER_GUIDE.CREATE,
            name: 'Create User Guide',
            description: 'Create a user guide with PDF or video content.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Settings', 'User Guide'],
            implies: [SETTINGS_CODE.USER_GUIDE.READ],
        }),
        createPermission({
            code: SETTINGS_CODE.USER_GUIDE.UPDATE,
            name: 'Update User Guide',
            description: 'Update a user guide and its PDF or video content.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Settings', 'User Guide'],
            implies: [SETTINGS_CODE.USER_GUIDE.READ],
        }),
        createPermission({
            code: SETTINGS_CODE.USER_GUIDE.DELETE,
            name: 'Delete User Guide',
            description: 'Delete a user guide and schedule its files for cleanup.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Settings', 'User Guide'],
            implies: [SETTINGS_CODE.USER_GUIDE.READ],
        }),
    ],
} as const

export const SETTINGS_PERMISSIONS: PermissionRegistryItem[] = Object.values(SETTINGS_GROUPS).flat()
