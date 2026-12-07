/**
 * DropdownRouter - Routes for dropdown endpoints
 */
import { Router, type Request, type RequestHandler } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import { dropdownController } from '../../controllers/api/DropdownController'
import { cacheResponse } from '../../middlewares/CacheResponseMiddleware'
import { CACHE_ENTITY, CACHE_TTL } from '../../helpers/cache/CacheKeyRegistry'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION } from '../../constants/AppConstants'
import { PERMISSION_CODE } from '../../constants/permissions'

const router = Router()

// Own callers do not need user options; the dropdown use case also enforces Read All.
router.get(
    '/dropdown/scan-report-users',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.SCAN_REPORT.READ_ALL),
    asyncHandler(dropdownController.listScanReportUsers.bind(dropdownController))
)

const requireUserGuideManager = requirePermission([
    PERMISSION_CODE.SETTINGS.USER_GUIDE.CREATE,
    PERMISSION_CODE.SETTINGS.USER_GUIDE.UPDATE,
    PERMISSION_CODE.SETTINGS.USER_GUIDE.DELETE,
], PERMISSION.CHECK_MODE.ANY)

/** Keep the existing role dropdown open to authenticated users unless filtering by permission. */
const guardRolePermissionFilter: RequestHandler = (req, res, next) => {
    const permissionCode = req.query.permissionCode
    if (typeof permissionCode !== 'string' || permissionCode.trim() === '') {
        return next()
    }
    return requireUserGuideManager(req, res, next)
}

const shouldBypassBcResourceDropdownCache = (req: Request): boolean => {
    const page = req.query.page
    const pageSize = req.query.pageSize
    const allowedDefaultQueryKeys = new Set(['page', 'pageSize'])
    const hasNonDefaultQuery = Object.keys(req.query).some((key) => !allowedDefaultQueryKeys.has(key))

    if (hasNonDefaultQuery) return true
    if (page && String(page) !== '1') return true
    if (pageSize && String(pageSize) !== '100') return true

    return false
}

// GET /dropdown/roles
router.get(
    '/dropdown/roles',
    AuthMiddleware,
    guardRolePermissionFilter,
    asyncHandler(dropdownController.listRoles.bind(dropdownController))
)

// GET /dropdown/customers
router.get(
    '/dropdown/customers',
    AuthMiddleware,
    // requirePermission(PERMISSION_CODE.COMMON.DROPDOWN.READ),
    asyncHandler(dropdownController.listCustomers.bind(dropdownController))
)

// GET /dropdown/projects?CustomerId=xxx
router.get(
    '/dropdown/projects',
    AuthMiddleware,
    // requirePermission(PERMISSION_CODE.COMMON.DROPDOWN.READ),
    asyncHandler(dropdownController.listProjects.bind(dropdownController))
)

// GET /dropdown/trucks
router.get(
    '/dropdown/trucks',
    AuthMiddleware,
    // requirePermission(PERMISSION_CODE.COMMON.DROPDOWN.READ),
    asyncHandler(dropdownController.listTrucks.bind(dropdownController))
)

// GET /dropdown/orders
router.get(
    '/dropdown/orders',
    AuthMiddleware,
    // requirePermission(PERMISSION_CODE.COMMON.DROPDOWN.READ),
    asyncHandler(dropdownController.listOrders.bind(dropdownController))
)

// GET /dropdown/orders/:orderId/items
router.get(
    '/dropdown/orders/:orderId/items',
    AuthMiddleware,
    // requirePermission(PERMISSION_CODE.COMMON.DROPDOWN.READ),
    asyncHandler(dropdownController.listOrderItems.bind(dropdownController))
)

// GET /dropdown/product-masters
router.get(
    '/dropdown/product-masters',
    AuthMiddleware,
    // requirePermission(PERMISSION_CODE.COMMON.DROPDOWN.READ),
    asyncHandler(dropdownController.listProductMasters.bind(dropdownController))
)

// GET /dropdown/items
router.get(
    '/dropdown/items',
    AuthMiddleware,
    // requirePermission(PERMISSION_CODE.COMMON.DROPDOWN.READ),
    asyncHandler(dropdownController.listItems.bind(dropdownController))
)

// GET /dropdown/bc/production-order-lines
router.get(
    '/dropdown/bc/production-order-lines',
    AuthMiddleware,
    // requirePermission(PERMISSION_CODE.COMMON.DROPDOWN.READ),
    asyncHandler(dropdownController.listBcProductionOrderLines.bind(dropdownController))
)

// GET /dropdown/bc/resources
router.get(
    '/dropdown/bc/resources',
    AuthMiddleware,
    // requirePermission(PERMISSION_CODE.COMMON.DROPDOWN.READ),
    cacheResponse(CACHE_ENTITY.bcResource, {
        ttl: CACHE_TTL.MEDIUM,
        skipOnSearch: true,
        maxCachedPage: 1,
        bypass: shouldBypassBcResourceDropdownCache,
    }),
    asyncHandler(dropdownController.listBcResources.bind(dropdownController))
)

export default router
