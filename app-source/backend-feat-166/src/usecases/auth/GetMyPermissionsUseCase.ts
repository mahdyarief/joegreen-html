import { validate } from '../../helpers/ZodHelper'
import { GetMyPermissionsQuerySchema } from '../../schemas/PermissionSchema'
import { buildPermissionTree } from '../../helpers/PermissionTreeHelper'
import { entityNotFound } from '../../helpers/ErrorHelper'

interface GetMyPermissionsResult {
    roleType: string
    permissionsFlat?: string[]
    permissionsTree?: any[]
}

interface AssignedPermissionItem {
    id: string
    code: string
    name: string
    path: string[]
}

export class GetMyPermissionsUseCase {
    /**
     * Resolve effective permissions for the currently authenticated user.
     *
     * Output format depends on `view` query:
     * - flat: permission code array
     * - tree: hierarchical permission structure
     * - both: flat + tree
     *
     * @param userId Authenticated account id.
     * @param query Raw query object from HTTP request.
     * @returns Permissions payload in requested view format.
     */
    async execute(userId: string, query: unknown): Promise<GetMyPermissionsResult> {
        // 1. Validate query params (view selector: flat/tree/both)
        const dto = validate(GetMyPermissionsQuerySchema, query || {})
        const { Account, Role, Permission } = DB_PRIMARY

        // 2. Load account + role + assigned permissions
        const account = await Account.findByPk(userId, {
            attributes: ['id', 'RoleId'],
            include: [
                {
                    model: Role,
                    as: 'Role',
                    required: true,
                    attributes: ['id', 'roleType'],
                    include: [
                        {
                            model: Permission,
                            as: 'Permissions',
                            attributes: ['id', 'code', 'name', 'path'],
                            through: { attributes: [] },
                            required: false,
                        },
                    ],
                },
            ],
        })

        // 3. Ensure authenticated account and role exist
        if (!account || !account.Role) {
            throw entityNotFound('Account')
        }

        // 4. Normalize assigned permissions and sort by code for deterministic output
        const assigned: AssignedPermissionItem[] = (account.Role.Permissions || [])
            .map((p: any) => ({
                id: p.id,
                code: p.code,
                name: p.name,
                path: p.path || ['Ungrouped'],
            }))
            .sort((a: AssignedPermissionItem, b: AssignedPermissionItem) => a.code.localeCompare(b.code))

        // 5. Build flat permission codes (used for flat and both views)
        const permissionsFlat = assigned.map((p: AssignedPermissionItem) => p.code)

        // 6. Return flat view only when requested
        if (dto.view === 'flat') {
            return {
                roleType: account.Role.roleType,
                permissionsFlat,
            }
        }

        // 7. Build tree view from normalized permissions
        const permissionsTree = buildPermissionTree(assigned, false, false)

        // 8. Return tree view only when requested
        if (dto.view === 'tree') {
            return {
                roleType: account.Role.roleType,
                permissionsTree,
            }
        }

        // 9. Default view=both: return flat + tree
        return {
            roleType: account.Role.roleType,
            permissionsFlat,
            permissionsTree,
        }
    }
}

export const getMyPermissionsUseCase = new GetMyPermissionsUseCase()
