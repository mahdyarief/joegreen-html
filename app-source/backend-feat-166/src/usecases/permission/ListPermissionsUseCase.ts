import { Op } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { ListPermissionsQuerySchema } from '../../schemas/PermissionSchema'
import { ACCOUNT, PERMISSION } from '../../constants/AppConstants'
import { buildPermissionTree } from '../../helpers/PermissionTreeHelper'
import { PERMISSION_REGISTRY } from '../../constants/permissions'

interface PermissionFlatItem {
    id: string
    code: string
    name: string
    description: string | null
    audience: string
    path: string[]
    implies: string[]
}

interface ListPermissionsResult {
    roleType: string
    permissionsFlat?: PermissionFlatItem[]
    permissionsTree?: any[]
}

export class ListPermissionsUseCase {
    /**
     * List permission catalog filtered by roleType.
     *
     * Response supports selectable view via query:
     * - flat: simple FE lookup/checklist
     * - tree: grouped rendering (menu/submenu hierarchy)
     * - both: flat + tree (default)
     */
    async execute(query: unknown): Promise<ListPermissionsResult> {
        // 1. Validate query params
        const dto = validate(ListPermissionsQuerySchema, query)

        // 2. Build allowed audiences based on roleType
        const audiences =
            dto.roleType === ACCOUNT.TYPE.INTERNAL
                ? [ACCOUNT.TYPE.INTERNAL, PERMISSION.AUDIENCE.BOTH]
                : [ACCOUNT.TYPE.EXTERNAL, PERMISSION.AUDIENCE.BOTH]

        const { Permission } = DB_PRIMARY

        // 3. Query permission catalog
        const permissions = await Permission.findAll({
            where: {
                audience: {
                    [Op.in]: audiences,
                },
            },
            attributes: ['id', 'code', 'name', 'description', 'audience', 'path'],
            order: [['code', 'ASC']],
        })

        // 4. Build flat response payload
        const impliesByCode = new Map(PERMISSION_REGISTRY.map((p) => [p.code, p.implies || []]))
        const permissionsFlat = permissions.map((p: any) => ({
            id: p.id,
            code: p.code,
            name: p.name,
            description: p.description,
            audience: p.audience,
            path: p.path,
            implies: impliesByCode.get(p.code) || [],
        }))

        // 5. Return payload based on requested view.
        if (dto.view === PERMISSION.ME_VIEW.FLAT) {
            return {
                roleType: dto.roleType,
                permissionsFlat,
            }
        }

        const permissionsTree = buildPermissionTree(permissionsFlat, true)

        if (dto.view === PERMISSION.ME_VIEW.TREE) {
            return {
                roleType: dto.roleType,
                permissionsTree,
            }
        }

        return {
            roleType: dto.roleType,
            permissionsFlat,
            permissionsTree,
        }
    }
}

export const listPermissionsUseCase = new ListPermissionsUseCase()
