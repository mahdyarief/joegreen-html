import { PERMISSION } from '../AppConstants'
import { createPermission, PermissionRegistryItem } from './types'
import { MASTER_DATA_CODE } from './masterData'

export const ORDER_CODE = {
    ORDER: {
        READ_ANY: 'order.order.read_any',
        APPROVE_CUSTOMER: 'order.order.approve_customer',
        APPROVE_ADMIN: 'order.order.approve_admin',
        ALLOW_CUSTOMER_EDIT: 'order.order.allow_customer_edit',
        CANCEL: 'order.order.cancel',
        MARK_ON_DELIVERY: 'order.order.mark_on_delivery',
        MARK_DELIVERED: 'order.order.mark_delivered',
        READ_ACTIVE_PROJECT: 'order.order.read_active_project',
        UPDATE_ANY: 'order.order.update_any',
        UPDATE_OWN: 'order.order.update_own',
        UPDATE_PROJECT: 'order.order.update_project',
        CREATE: 'order.order.create',
        CREATE_ANY: 'order.order.create_any',
        UPDATE_SHIPPING: 'order.order.update_shipping',
        PRINT_DETAIL: 'order.order.print_detail',
    },
    REPLACEMENT_CLAIM: {
        CREATE: 'order.replacement_claim.create',
        READ_ANY: 'order.replacement_claim.read_any',
        READ_ACTIVE_PROJECT: 'order.replacement_claim.read_active_project',
        APPROVE: 'order.replacement_claim.approve',
    },
} as const

export const ORDER_GROUPS = {
    ORDER_LIST_TRACKING: [
        createPermission({
            code: ORDER_CODE.ORDER.READ_ANY,
            name: 'Read All Orders',
            description: 'View all orders across all customers and projects, including order details and status history.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Order', 'Order List & Tracking'],
        }),
        createPermission({
            code: ORDER_CODE.ORDER.APPROVE_ADMIN,
            name: 'Admin Approval',
            description: 'Confirm or request revision for orders submitted by customer approvers.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Order', 'Order List & Tracking'],
            implies: [ORDER_CODE.ORDER.READ_ANY],
        }),
        createPermission({
            code: ORDER_CODE.ORDER.UPDATE_ANY,
            name: 'Update Any Order',
            description: 'Update any order across all customers and projects without ownership restriction.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Order', 'Order List & Tracking'],
            implies: [ORDER_CODE.ORDER.READ_ANY, MASTER_DATA_CODE.PROJECT.READ],
        }),
        createPermission({
            code: ORDER_CODE.ORDER.CREATE_ANY,
            name: 'Create Any Order',
            description: 'Create a new order for any active project across all customers.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Order', 'Order List & Tracking'],
            implies: [ORDER_CODE.ORDER.READ_ANY, MASTER_DATA_CODE.PROJECT.READ],
        }),
        createPermission({
            code: ORDER_CODE.ORDER.ALLOW_CUSTOMER_EDIT,
            name: 'Allow Customer Edit',
            description: 'Allow customer creator to edit a confirmed order once before the order re-enters the approval flow.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Order', 'Order List & Tracking'],
            implies: [ORDER_CODE.ORDER.READ_ANY],
        }),
        createPermission({
            code: ORDER_CODE.ORDER.CANCEL,
            name: 'Cancel Order',
            description: 'Cancel any order and cascade the final-state flow to replacement claims when needed.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Order', 'Order List & Tracking'],
            implies: [ORDER_CODE.ORDER.READ_ANY],
        }),
        // createPermission({
        //     code: ORDER_CODE.ORDER.MARK_ON_DELIVERY,
        //     name: 'Mark On Delivery',
        //     description: 'Mark an order as on delivery after dispatch starts.',
        //     audience: PERMISSION.AUDIENCE.INTERNAL,
        //     path: ['Order', 'Order List & Tracking'],
        //     implies: [ORDER_CODE.ORDER.READ_ANY],
        // }),
        // createPermission({
        //     code: ORDER_CODE.ORDER.MARK_DELIVERED,
        //     name: 'Mark Delivered',
        //     description: 'Mark an order as delivered after goods are received.',
        //     audience: PERMISSION.AUDIENCE.INTERNAL,
        //     path: ['Order', 'Order List & Tracking'],
        //     implies: [ORDER_CODE.ORDER.READ_ANY],
        // }),
    ],
    ORDER_HISTORY: [
        createPermission({
            code: ORDER_CODE.ORDER.READ_ACTIVE_PROJECT,
            name: 'Read Orders in Active Project',
            description: 'View orders only for the currently active project.',
            audience: PERMISSION.AUDIENCE.EXTERNAL,
            path: ['Order', 'Order History'],
        }),
        createPermission({
            code: ORDER_CODE.ORDER.APPROVE_CUSTOMER,
            name: 'Customer Approval',
            description: 'Approve or reject newly created orders within the active project as customer approver.',
            audience: PERMISSION.AUDIENCE.EXTERNAL,
            path: ['Order', 'Order History'],
            implies: [ORDER_CODE.ORDER.READ_ACTIVE_PROJECT],
        }),
        createPermission({
            code: ORDER_CODE.ORDER.UPDATE_OWN,
            name: 'Update Own Order',
            description: 'Update order details for orders created by the current customer user in the active project.',
            audience: PERMISSION.AUDIENCE.EXTERNAL,
            path: ['Order', 'Order History'],
        }),
        createPermission({
            code: ORDER_CODE.ORDER.UPDATE_PROJECT,
            name: 'Update Project Order',
            description: 'Update order details for any order in the active project without requiring creator ownership.',
            audience: PERMISSION.AUDIENCE.EXTERNAL,
            path: ['Order', 'Order History'],
        }),
        createPermission({
            code: ORDER_CODE.ORDER.UPDATE_SHIPPING,
            name: 'Update Order Shipping',
            description: 'Update shipping details. Internal users can update any order; customer users are limited to the active project.',
            audience: PERMISSION.AUDIENCE.BOTH,
            path: ['Order', 'Order History'],
        }),
        createPermission({
            code: ORDER_CODE.ORDER.PRINT_DETAIL,
            name: 'Print Order Detail',
            description: 'Print order detail documents for operational or customer reference.',
            audience: PERMISSION.AUDIENCE.BOTH,
            path: ['Order', 'Order Detail'],
        }),
    ],
    CREATE_ORDER: [
        createPermission({
            code: ORDER_CODE.ORDER.CREATE,
            name: 'Create Order',
            description: 'Create a new order for the active project.',
            audience: PERMISSION.AUDIENCE.EXTERNAL,
            path: ['Order', 'Create Order'],
        }),
    ],
    REPLACEMENT_CLAIMS: [
        createPermission({
            code: ORDER_CODE.REPLACEMENT_CLAIM.CREATE,
            name: 'Create Replacement Claim',
            description: 'Create replacement claims for confirmed orders in the active project.',
            audience: PERMISSION.AUDIENCE.EXTERNAL,
            path: ['Order', 'Order Replacement'],
        }),
        createPermission({
            code: ORDER_CODE.REPLACEMENT_CLAIM.READ_ACTIVE_PROJECT,
            name: 'Read Replacement Claims in Active Project',
            description: 'View replacement claims for orders in the currently active project.',
            audience: PERMISSION.AUDIENCE.EXTERNAL,
            path: ['Order', 'Order Replacement'],
        }),
        createPermission({
            code: ORDER_CODE.REPLACEMENT_CLAIM.READ_ANY,
            name: 'Read All Replacement Claims',
            description: 'View all replacement claims across customers and projects.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Order', 'Order Replacement'],
        }),
        createPermission({
            code: ORDER_CODE.REPLACEMENT_CLAIM.APPROVE,
            name: 'Approve Replacement Claim',
            description: 'Approve or reject submitted replacement claims.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Order', 'Order Replacement'],
            implies: [ORDER_CODE.REPLACEMENT_CLAIM.READ_ANY],
        }),
    ],
} as const

export const ORDER_PERMISSIONS: PermissionRegistryItem[] = Object.values(ORDER_GROUPS).flat()
