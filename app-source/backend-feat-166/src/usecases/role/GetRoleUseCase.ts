/**
 * GetRoleUseCase - Get a single role by ID
 */
import { entityNotFound } from '../../helpers/ErrorHelper'
import { DeletedScopeType, DELETED_SCOPE } from '../../schemas/CommonSchema'
interface GetRoleResult {
    id: string
    name: string
    roleType: string
    createdAt: Date
    updatedAt: Date | null
    deletedAt: Date | null
    PermissionIds: string[]
    permissions: Array<{
        id: string
        code: string
        name: string
    }>
}

interface RolePermissionItem {
    id: string
    code: string
    name: string
}

export class GetRoleUseCase {
    /**
     * Load one role by id, then apply the requested deleted-scope contract
     * against the fetched row.
     */
    async execute(id: string, deletedScope: DeletedScopeType = DELETED_SCOPE.ACTIVE): Promise<GetRoleResult> {
        const { Role, Permission } = DB_PRIMARY

        // Step 1: load the row from the full dataset so scope checks stay in one code path.
        const role = await Role.findByPk(id, {
            paranoid: false,
            include: [
                {
                    model: Permission,
                    as: 'Permissions',
                    attributes: ['id', 'code', 'name'],
                    through: { attributes: [] },
                    required: false,
                },
            ],
        })

        // Step 2: fail fast when no matching role is found.
        if (!role) {
            throw entityNotFound('Role')
        }

        // Step 3: enforce the deleted scope against the fetched row.
        if (deletedScope === DELETED_SCOPE.ACTIVE && role.deletedAt) {
            throw entityNotFound('Role')
        }

        if (deletedScope === DELETED_SCOPE.DELETED && !role.deletedAt) {
            throw entityNotFound('Role')
        }

        // Step 4: normalize and sort permissions for deterministic output.
        const permissions: RolePermissionItem[] = (role.Permissions || [])
            .map((p: any) => ({
                id: p.id,
                code: p.code,
                name: p.name,
            }))
            .sort((a: RolePermissionItem, b: RolePermissionItem) => a.code.localeCompare(b.code))

        return {
            id: role.id,
            name: role.name,
            roleType: role.roleType,
            createdAt: role.createdAt,
            updatedAt: role.updatedAt,
            deletedAt: role.deletedAt,
            PermissionIds: permissions.map((p: RolePermissionItem) => p.id),
            permissions,
        }
    }
}

// Singleton export
export const getRoleUseCase = new GetRoleUseCase()
