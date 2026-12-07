import { PERMISSION_CODE } from '../../../constants/permissions'
import { permissionCheckHelper } from '../../../helpers/PermissionCheckHelper'

export interface UserGuideAccessContext {
    RoleId: string
    isManager: boolean
}

const managementPermissionCodes = [
    PERMISSION_CODE.SETTINGS.USER_GUIDE.CREATE,
    PERMISSION_CODE.SETTINGS.USER_GUIDE.UPDATE,
    PERMISSION_CODE.SETTINGS.USER_GUIDE.DELETE,
]

/** Resolves the current role's User Guide access scope from cached RBAC permissions. */
export const userGuideAccessHelper = {
    async resolve(RoleId: string): Promise<UserGuideAccessContext> {
        const permissionCodes = await permissionCheckHelper.getRolePermissionCodes(RoleId)
        const permissionSet = new Set(permissionCodes)

        return {
            RoleId,
            isManager: managementPermissionCodes.some((code) => permissionSet.has(code)),
        }
    },
}
