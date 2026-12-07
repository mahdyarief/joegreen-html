/**
 * CreateAccountUseCase - Create a new account/user
 * Works for both internal users and customer users
 */
import { v7 as uuidv7 } from 'uuid'
import { Transaction } from 'sequelize'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { CreateAccountSchema } from '../../schemas/AccountSchema'
import { validationHelper } from '../../helpers/ValidationHelper'
import { passwordHelper } from '../../helpers/PasswordHelper'
import { badRequest, validationError } from '../../helpers/ErrorHelper'

interface CreateAccountResult {
    id: string
}

export class CreateAccountUseCase {
    async execute(input: unknown): Promise<CreateAccountResult> {
        // 1. Validate input
        const dto = validateAllOrThrow(CreateAccountSchema, input)

        // 2. Fail fast validations (outside transaction)
        await validationHelper.ensureEmailUnique(dto.email)
        await validationHelper.ensureRoleExists(dto.RoleId)

        // 3. Validate CustomerId based on role
        const customerId = await validationHelper.validateCustomerIdForRole(dto.RoleId, dto.CustomerId)

        // 4. Customer role must have at least 1 project
        if (customerId && (!dto.ProjectIds || dto.ProjectIds.length === 0)) {
            throw badRequest('ProjectIdsRequiredForCustomer')
        }

        const { Account, ProjectAccount, Project, sequelize } = DB_PRIMARY

        // 5. Hash password (outside transaction - CPU intensive)
        const hashedPassword = await passwordHelper.hash(dto.password)

        // 6. Validate projects belong to customer (before transaction)
        if (dto.ProjectIds && dto.ProjectIds.length > 0 && customerId) {
            const validProjects = await Project.count({
                where: {
                    id: dto.ProjectIds,
                    CustomerId: customerId,
                },
            })

            if (validProjects !== dto.ProjectIds.length) {
                throw validationError('Some projects do not belong to the selected customer')
            }
        }

        // 7. Create account and assign projects in transaction
        const id = uuidv7()
        await sequelize.transaction(async (t: Transaction) => {
            await Account.create({
                id,
                email: dto.email,
                password: hashedPassword,
                fullName: dto.fullName,
                status: dto.status,
                RoleId: dto.RoleId,
                CustomerId: customerId,
            }, { transaction: t })

            // Assign projects if provided (only for customer roles)
            if (dto.ProjectIds && dto.ProjectIds.length > 0 && customerId) {
                await ProjectAccount.bulkCreate(
                    dto.ProjectIds.map(projectId => ({ ProjectId: projectId, AccountId: id })),
                    { transaction: t, ignoreDuplicates: true }
                )
            }
        })

        return { id }
    }
}

// Singleton export
export const createAccountUseCase = new CreateAccountUseCase()


