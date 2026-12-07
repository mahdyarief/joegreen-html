/**
 * CreateRoleUseCase - Create a new role
 */
import { v7 as uuidv7 } from 'uuid'
import { Op, Transaction } from 'sequelize'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { CreateRoleSchema } from '../../schemas/RoleSchema'
import { validationHelper } from '../../helpers/ValidationHelper'
import { permissionPolicyHelper } from '../../helpers/PermissionPolicyHelper'

interface CreateRoleResult {
    id: string
    roleType: string
    PermissionIds: string[]
}

export class CreateRoleUseCase {
    async execute(input: unknown): Promise<CreateRoleResult> {
        // 1. Validate input
        const dto = validateAllOrThrow(CreateRoleSchema, input)

        // 2. Fail fast: ensure name is unique
        await validationHelper.ensureRoleNameUnique(dto.name)

        const { Role, RolePermission, Permission, sequelize } = DB_PRIMARY

        // 3. Validate permission existence + audience compatibility
        const selectedPermissions = await validationHelper.ensurePermissionsExist(dto.PermissionIds)
        permissionPolicyHelper.validateAudience(dto.roleType, selectedPermissions)

        // Expand implied permissions from registry policy
        const impliedCodes = permissionPolicyHelper.collectImpliedPermissionCodes(
            selectedPermissions.map((p) => p.code)
        )
        const impliedPermissions = impliedCodes.length
            ? await Permission.findAll({
                where: { code: { [Op.in]: impliedCodes } },
                attributes: ['id'],
            })
            : []
        const PermissionIds = [
            ...new Set([
                ...dto.PermissionIds,
                ...impliedPermissions.map((p: any) => p.id),
            ]),
        ]

        // 4. Create role + pivot records in transaction
        const id = uuidv7()
        await sequelize.transaction(async (t: Transaction) => {
            await Role.create({
                id,
                name: dto.name,
                roleType: dto.roleType,
            }, { transaction: t })

            if (PermissionIds.length > 0) {
                await RolePermission.bulkCreate(
                    PermissionIds.map((PermissionId) => ({
                        RoleId: id,
                        PermissionId,
                    })),
                    { transaction: t, ignoreDuplicates: true }
                )
            }
        })

        return { id, roleType: dto.roleType, PermissionIds }
    }
}

// Singleton export
export const createRoleUseCase = new CreateRoleUseCase()
