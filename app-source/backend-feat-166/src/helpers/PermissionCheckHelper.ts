/**
 * PermissionCheckHelper - Runtime role-permission lookup and evaluation
 */
import { QueryTypes } from 'sequelize'
import { CACHE_TAG, cacheFn } from './cache'
import { CACHE_KEYS, CACHE_TTL } from './cache'

class PermissionCheckHelper {
    /**
     * Get unique permission codes assigned to a role (cached).
     *
     * @param roleId Role identifier to resolve permission assignments.
     * @returns Sorted unique permission code list for the role. Returns empty array when role is not found.
     */
    async getRolePermissionCodes(roleId: string): Promise<string[]> {
        return cacheFn(
            CACHE_KEYS.rbac.rolePermissions(roleId),
            () => this._queryRolePermissionCodes(roleId),
            { ttl: CACHE_TTL.MEDIUM, tags: [CACHE_TAG.rbac.allRbac] }
        )
    }

    /**
     * Raw DB query for role permission codes (uncached).
     * @internal
     */
    private async _queryRolePermissionCodes(roleId: string): Promise<string[]> {
        const { sequelize } = DB_PRIMARY

        const rows = await sequelize.query<{ code: string }>(
            `
            SELECT p.code
            FROM tb_role_permission rp
            INNER JOIN tb_permission p ON p.id = rp.PermissionId
            WHERE rp.RoleId = :roleId
            `,
            {
                type: QueryTypes.SELECT,
                replacements: { roleId },
            }
        )

        return rows
            .map((row: { code: string }) => row.code)
            .filter((code: string | null | undefined): code is string => !!code)
    }

    /**
     * Check whether role has all required permissions.
     *
     * @param roleId Role identifier to evaluate.
     * @param requiredCodes Required permission codes.
     * @returns True when role has every required permission; true as well when input is empty.
     */
    async hasAll(roleId: string, requiredCodes: string[]): Promise<boolean> {
        const normalized = Array.from(new Set(requiredCodes.filter(Boolean)))
        if (normalized.length === 0) return true

        const roleCodes = await this.getRolePermissionCodes(roleId)
        const roleSet = new Set(roleCodes)

        return normalized.every((code) => roleSet.has(code))
    }

    /**
     * Check whether role has at least one required permission.
     *
     * @param roleId Role identifier to evaluate.
     * @param requiredCodes Required permission codes.
     * @returns True when role has at least one required permission; true as well when input is empty.
     */
    async hasAny(roleId: string, requiredCodes: string[]): Promise<boolean> {
        const normalized = Array.from(new Set(requiredCodes.filter(Boolean)))
        if (normalized.length === 0) return true

        const roleCodes = await this.getRolePermissionCodes(roleId)
        const roleSet = new Set(roleCodes)

        return normalized.some((code) => roleSet.has(code))
    }
}

export const permissionCheckHelper = new PermissionCheckHelper()
