import { PERMISSION } from '../AppConstants'
import { createPermission, PermissionRegistryItem } from './types'

export const REPORT_CODE = {
    CUSTOMER_COMPLAINT: {
        READ: 'reports.customer_complaint.read',
    },
    ORDER_VOLUME_TREND: {
        READ: 'reports.order_volume_trend.read',
    },
    PRODUCT_CONTRIBUTION: {
        READ: 'reports.product_contribution.read',
    },
    CUSTOMER_ACTIVITY: {
        READ: 'reports.customer_activity.read',
    },
} as const

export const REPORT_GROUPS = {
    CUSTOMER_COMPLAINT: [
        createPermission({
            code: REPORT_CODE.CUSTOMER_COMPLAINT.READ,
            name: 'Read Customer Complaint Report',
            description: 'View customer complaint and replacement claim reports, including summary, trends, product ranking, and detailed reports.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Reports', 'Customer Complaint / Panel Replacement'],
        }),
    ],
    ORDER_VOLUME_TREND: [
        createPermission({
            code: REPORT_CODE.ORDER_VOLUME_TREND.READ,
            name: 'Read Order Volume Trend',
            description: 'View order volume and trend reports, including summary, trend charts, and order history.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Reports', 'Order Volume & Trend'],
        }),
    ],
    PRODUCT_CONTRIBUTION: [
        createPermission({
            code: REPORT_CODE.PRODUCT_CONTRIBUTION.READ,
            name: 'Read Product Contribution',
            description: 'View product contribution reports, including summary, top products, and detailed contribution list.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Reports', 'Product Contribution'],
        }),
    ],
    CUSTOMER_ACTIVITY: [
        createPermission({
            code: REPORT_CODE.CUSTOMER_ACTIVITY.READ,
            name: 'Read Customer Activity',
            description: 'View customer activity reports, including summary, top customers, trend, and detailed activity list.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Reports', 'Customer Activity'],
        }),
    ],
} as const

export const REPORT_PERMISSIONS: PermissionRegistryItem[] = Object.values(REPORT_GROUPS).flat()
