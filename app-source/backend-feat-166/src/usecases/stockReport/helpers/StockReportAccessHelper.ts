import { PERMISSION_CODE } from '../../../constants/permissions'
import { accessDenied } from '../../../helpers/ErrorHelper'
import { permissionCheckHelper } from '../../../helpers/PermissionCheckHelper'
import type { StockReportActor } from '../../../types/StockReport'

/**
 * Require the authenticated role's report capability, even when middleware RBAC is bypassed.
 * Caller-supplied query claims cannot grant access. Missing context or permission raises API 403.
 */
export async function requireStockReportAccess(actor: StockReportActor | undefined): Promise<void> {
    if (!actor?.id || !actor.RoleId) throw accessDenied('InsufficientPermission')
    const codes = await permissionCheckHelper.getRolePermissionCodes(actor.RoleId)
    if (!codes.includes(PERMISSION_CODE.INVENTORY.STOCK_REPORT.READ)) {
        throw accessDenied('InsufficientPermission')
    }
}
