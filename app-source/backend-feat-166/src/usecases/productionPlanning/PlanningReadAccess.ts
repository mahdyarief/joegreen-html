import { isExternalAccount } from "../../helpers/AuthContextHelper";
import { accessDenied, unauthorized } from "../../helpers/ErrorHelper";
import { permissionCheckHelper } from "../../helpers/PermissionCheckHelper";
import { PERMISSION_CODE } from "../../constants/permissions";

export interface PlanningReadActor {
    id: string;
    RoleId: string;
    CustomerId?: string | null;
}

/** Enforce the trusted internal audience; route middleware owns action-specific RBAC. */
export function requirePlanningInternalActor(
    actor?: PlanningReadActor,
): asserts actor is PlanningReadActor {
    if (!actor?.id) throw unauthorized();
    if (isExternalAccount(actor)) throw accessDenied();
}

/** Response action flags only; endpoint authorization belongs to RequirePermissionMiddleware. */
export async function planningActionPermissions(actor?: PlanningReadActor) {
    requirePlanningInternalActor(actor);
    const codes = new Set(
        await permissionCheckHelper.getRolePermissionCodes(actor.RoleId),
    );
    const permission = PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING;
    return {
        canUpdate: codes.has(permission.UPDATE),
        canDelete: codes.has(permission.DELETE),
    };
}
