/**
 * UpdateRoleUseCase - Update an existing role
 */
import { entityNotFound } from '../../helpers/ErrorHelper'
import { Op, Transaction } from 'sequelize'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { UpdateRoleSchema } from '../../schemas/RoleSchema'
import { validationHelper } from '../../helpers/ValidationHelper'
import { permissionPolicyHelper } from '../../helpers/PermissionPolicyHelper'

export class UpdateRoleUseCase {
    async execute(id: string, input: unknown): Promise<{ id: string; roleType: string; PermissionIds: string[] }> {
        // 1. Validate input
        const dto = validateAllOrThrow(UpdateRoleSchema, input)

        const { Role, Permission, RolePermission, sequelize } = DB_PRIMARY

        // 2. Guard clause: check if role exists
        const role = await Role.findByPk(id)
        if (!role) {
            throw entityNotFound('Role')
        }

        // 3. Fail fast: ensure name is unique (if updating name)
        if (dto.name && dto.name !== role.name) {
            await validationHelper.ensureRoleNameUnique(dto.name, id)
        }

        // 4. Validate permission updates (if provided)
        let PermissionIds: string[] = []
        if (dto.PermissionIds) {
            const selectedPermissions = await validationHelper.ensurePermissionsExist(dto.PermissionIds)
            permissionPolicyHelper.validateAudience(role.roleType, selectedPermissions)

            const impliedCodes = permissionPolicyHelper.collectImpliedPermissionCodes(
                selectedPermissions.map((p) => p.code)
            )
            const impliedPermissions = impliedCodes.length
                ? await Permission.findAll({
                    where: { code: { [Op.in]: impliedCodes } },
                    attributes: ['id'],
                })
                : []

            PermissionIds = [
                ...new Set([
                    ...dto.PermissionIds,
                    ...impliedPermissions.map((p: any) => p.id),
                ]),
            ]
        } else {
            const current = await RolePermission.findAll({
                where: { RoleId: id },
                attributes: ['PermissionId'],
            })
            PermissionIds = current.map((r: any) => r.PermissionId)
        }

        // 5. Update role and permission set (replace strategy)
        await sequelize.transaction(async (t: Transaction) => {
            if (dto.name) {
                await role.update({ name: dto.name }, { transaction: t })
            }

            if (dto.PermissionIds) {
                await RolePermission.destroy({
                    where: { RoleId: id },
                    transaction: t,
                })

                if (PermissionIds.length > 0) {
                    await RolePermission.bulkCreate(
                        PermissionIds.map((PermissionId) => ({
                            RoleId: id,
                            PermissionId,
                        })),
                        { transaction: t, ignoreDuplicates: true }
                    )
                }
            }
        })

        return {
            id: role.id,
            roleType: role.roleType,
            PermissionIds,
        }
    }
}

// Singleton export
export const updateRoleUseCase = new UpdateRoleUseCase()
