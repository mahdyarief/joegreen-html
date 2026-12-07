/**
 * UpdateAccountUseCase - Update an existing account/user
 * Includes role category switch restriction and project assignment
 */
import { Transaction } from 'sequelize'
import { entityNotFound, badRequest, validationError } from '../../helpers/ErrorHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { UpdateAccountSchema } from '../../schemas/AccountSchema'
import { validationHelper } from '../../helpers/ValidationHelper'
import { passwordHelper } from '../../helpers/PasswordHelper'
import { authHelper } from '../../helpers/AuthHelper'

export class UpdateAccountUseCase {
    async execute(id: string, input: unknown): Promise<void> {
        // 1. Validate input
        const dto = validateAllOrThrow(UpdateAccountSchema, input)

        const { Account, ProjectAccount, Project, sequelize } = DB_PRIMARY

        // 2. Guard clause: check if account exists
        const account = await Account.findByPk(id)
        if (!account) {
            throw entityNotFound('Account')
        }

        const previousStatus = account.status
        const previousRoleId = account.RoleId

        // 3. Fail fast validations (outside transaction)
        if (dto.email && dto.email !== account.email) {
            await validationHelper.ensureEmailUnique(dto.email, id)
        }

        // Determine effective RoleId for CustomerId validation
        const effectiveRoleId = dto.RoleId ?? account.RoleId

        // If role is changing, validate category switch
        if (dto.RoleId && dto.RoleId !== previousRoleId) {
            await validationHelper.ensureRoleExists(dto.RoleId)
            await validationHelper.validateRoleCategorySwitch(previousRoleId, dto.RoleId)
        }

        // 4. Build update data
        const updateData: any = {}

        if (dto.email !== undefined) updateData.email = dto.email
        if (dto.fullName !== undefined) updateData.fullName = dto.fullName
        if (dto.RoleId !== undefined) updateData.RoleId = dto.RoleId
        if (dto.status !== undefined) updateData.status = dto.status

        // Handle CustomerId based on role
        let effectiveCustomerId = account.CustomerId
        if (dto.CustomerId !== undefined) {
            const customerId = await validationHelper.validateCustomerIdForRole(effectiveRoleId, dto.CustomerId)
            updateData.CustomerId = customerId
            effectiveCustomerId = customerId
        }

        // If CustomerId changed, ProjectIds is REQUIRED
        const customerChanged = dto.CustomerId !== undefined && dto.CustomerId !== account.CustomerId
        if (customerChanged && dto.ProjectIds === undefined) {
            throw badRequest('ProjectIdsRequiredWhenChangingCustomer')
        }

        // 5. Hash password if provided (outside transaction - CPU intensive)
        if (dto.password) {
            updateData.password = await passwordHelper.hash(dto.password)
        }

        // 6. Validate projects belong to customer (before transaction)
        if (dto.ProjectIds !== undefined && effectiveCustomerId && dto.ProjectIds.length > 0) {
            const validProjects = await Project.count({
                where: {
                    id: dto.ProjectIds,
                    CustomerId: effectiveCustomerId,
                },
            })

            if (validProjects !== dto.ProjectIds.length) {
                throw validationError('Some projects do not belong to the selected customer')
            }
        }

        // 7. Update account and replace projects in transaction
        await sequelize.transaction(async (t: Transaction) => {
            if (Object.keys(updateData).length > 0) {
                await account.update(updateData, { transaction: t })
            }

            // Handle ProjectIds (replace all)
            if (dto.ProjectIds !== undefined && effectiveCustomerId) {
                // Delete existing assignments
                await ProjectAccount.destroy({ where: { AccountId: id }, transaction: t })

                // Insert new assignments
                if (dto.ProjectIds.length > 0) {
                    await ProjectAccount.bulkCreate(
                        dto.ProjectIds.map(projectId => ({ ProjectId: projectId, AccountId: id })),
                        { transaction: t, ignoreDuplicates: true }
                    )
                }
            }
        })

        // 8. Invalidate session cache if status, role, or projects changed
        // AuthMiddleware will refresh from DB on next request
        const roleChanged = dto.RoleId !== undefined && dto.RoleId !== previousRoleId
        const statusChanged = dto.status !== undefined && dto.status !== previousStatus
        const projectsChanged = dto.ProjectIds !== undefined

        if (statusChanged || roleChanged || projectsChanged) {
            await authHelper.invalidateSession(id)
        }
    }
}

// Singleton export
export const updateAccountUseCase = new UpdateAccountUseCase()
