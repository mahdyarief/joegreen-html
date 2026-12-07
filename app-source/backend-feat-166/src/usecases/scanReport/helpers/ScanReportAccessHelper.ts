import { PERMISSION_CODE } from '../../../constants/permissions'
import { accessDenied } from '../../../helpers/ErrorHelper'
import { permissionCheckHelper } from '../../../helpers/PermissionCheckHelper'
import type { ScanReportActor } from '../../../types/ScanReport'

interface ScanReportAccess {
    canReadAll: boolean
    /** Effective actor predicate; undefined means all actors only after Read All is verified. */
    actorId: string | undefined
}

/**
 * Resolve feature scope independently of the route middleware's optional RBAC bypass.
 * Read All takes precedence; Read Own can never select another account.
 *
 * @param actor Authenticated account/role context supplied by the controller, not query input.
 * @param requestedUserId Optional validated actor UUID, including historical actors for Read All.
 * @returns Verified capability and the effective actor filter for history queries.
 * @throws API 403 when trusted context or feature permission is missing, or Own selects another actor.
 */
export async function resolveScanReportAccess(
    actor: ScanReportActor | undefined,
    requestedUserId?: string
): Promise<ScanReportAccess> {
    if (!actor?.id || !actor.RoleId) throw accessDenied('InsufficientPermission')

    // Reuse the existing role-permission cache without treating middleware bypass as permission.
    const codes = await permissionCheckHelper.getRolePermissionCodes(actor.RoleId)
    const permission = PERMISSION_CODE.INVENTORY.SCAN_REPORT
    if (codes.includes(permission.READ_ALL)) {
        return { canReadAll: true, actorId: requestedUserId }
    }

    // UUID casing must not cause an account to be rejected when explicitly selecting itself.
    if (!codes.includes(permission.READ_OWN) ||
        (requestedUserId && requestedUserId.toLowerCase() !== actor.id.toLowerCase())) {
        throw accessDenied('InsufficientPermission')
    }

    return { canReadAll: false, actorId: actor.id }
}
