import { Request, Response, NextFunction } from 'express'
import asyncHandler from 'express-async-handler'
import { accessDenied } from '../helpers/ErrorHelper'
import { permissionCheckHelper } from '../helpers/PermissionCheckHelper'
import { PERMISSION, PermissionCheckModeType } from '../constants/AppConstants'
import config from '../config/AllConfig'

const normalizeCodes = (codes: string | string[]): string[] =>
    Array.from(
        new Set(
            // Normalize input into trimmed, unique, non-empty permission codes.
            (Array.isArray(codes) ? codes : [codes])
                .map((code) => String(code || '').trim())
                .filter(Boolean)
        )
    )

/**
 * RequirePermission middleware factory.
 *
 * @param codes Permission code(s) to validate.
 * @param mode Permission check mode. `all` requires every code, `any` requires at least one code.
 * @returns Express middleware wrapped with async error handling.
 *
 * @example
 * // Require all listed permissions
 * router.put(
 *   '/trucks/:id',
 *   AuthMiddleware,
 *   requirePermission(
 *     [
 *       PERMISSION_CODE.MASTER_DATA.TRUCK.READ,
 *       PERMISSION_CODE.MASTER_DATA.TRUCK.UPDATE,
 *     ],
 *     PERMISSION.CHECK_MODE.ALL
 *   ),
 *   asyncHandler(controller.handleUpdate.bind(controller))
 * )
 *
 * @example
 * // Require any one of the listed permissions
 * router.get(
 *   '/trucks',
 *   AuthMiddleware,
 *   requirePermission(
 *     [
 *       PERMISSION_CODE.MASTER_DATA.TRUCK.READ,
 *       PERMISSION_CODE.MASTER_DATA.TRUCK.UPDATE,
 *     ],
 *     PERMISSION.CHECK_MODE.ANY
 *   ),
 *   asyncHandler(controller.handleReadAll.bind(controller))
 * )
 */
export const requirePermission = (
    codes: string | string[],
    mode: PermissionCheckModeType = PERMISSION.CHECK_MODE.ALL
) =>
    asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
        // Step 1: Optional bypass for local/testing environments.
        if (!config.env.RBAC_ENFORCEMENT) {
            return next()
        }

        // Step 2: Normalize and validate required permission list.
        const requiredCodes = normalizeCodes(codes)
        if (requiredCodes.length === 0) {
            return next()
        }

        // Step 3: Extract role from authenticated user context.
        const { userActive } = res.locals
        const roleId = userActive?.RoleId
        if (!roleId) {
            throw accessDenied('InsufficientPermission')
        }

        // Step 4: Evaluate permission based on configured check mode.
        const isAllowed =
            mode === PERMISSION.CHECK_MODE.ANY
                ? await permissionCheckHelper.hasAny(roleId, requiredCodes)
                : await permissionCheckHelper.hasAll(roleId, requiredCodes)

        // Step 5: Block request when role lacks required permission(s).
        if (!isAllowed) {
            throw accessDenied('InsufficientPermission')
        }

        // Step 6: Continue to next middleware/controller.
        next()
    })

export default requirePermission
