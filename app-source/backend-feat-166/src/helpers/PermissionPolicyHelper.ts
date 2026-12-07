import { badRequest } from './ErrorHelper'
import { ACCOUNT, PERMISSION, PermissionAudienceType } from '../constants/AppConstants'
import { PERMISSION_REGISTRY } from '../constants/permissions'

interface PermissionLike {
    id: string
    code: string
    audience: PermissionAudienceType
}

const IMPLIES_BY_CODE = new Map(
    PERMISSION_REGISTRY.map((p) => [p.code, p.implies || []])
)

export const permissionPolicyHelper = {
    /**
     * Validate that permission audience is compatible with role type.
     * Throws 400 when at least one permission is outside the allowed audience.
     *
     * @param roleType Role type to validate against (INTERNAL/EXTERNAL).
     * @param permissions Selected permission records.
     * @returns void
     */
    validateAudience(roleType: string, permissions: PermissionLike[]) {
        const allowedAudience: Set<PermissionAudienceType> =
            roleType === ACCOUNT.TYPE.INTERNAL
                ? new Set([ACCOUNT.TYPE.INTERNAL, PERMISSION.AUDIENCE.BOTH])
                : new Set([ACCOUNT.TYPE.EXTERNAL, PERMISSION.AUDIENCE.BOTH])

        const invalid = permissions.find((p) => !allowedAudience.has(p.audience))
        if (invalid) {
            throw badRequest('PermissionNotAllowedForRoleType')
        }
    },

    /**
     * Collect implied permission codes based on registry config.
     *
     * Expansion is transitive:
     * if A implies B and B implies C, selecting A yields [B, C].
     *
     * @param codes Selected permission codes.
     * @returns List of implied permission codes (unique).
     */
    collectImpliedPermissionCodes(codes: string[]): string[] {
        const implied = new Set<string>()
        const visited = new Set<string>()
        const stack = [...codes]

        while (stack.length > 0) {
            const code = stack.pop()
            if (!code || visited.has(code)) continue
            visited.add(code)

            const next = IMPLIES_BY_CODE.get(code) || []
            for (const child of next) {
                if (!implied.has(child)) {
                    implied.add(child)
                    stack.push(child)
                }
            }
        }

        return [...implied]
    },
}
