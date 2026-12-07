/**
 * CreateCustomerUseCase - Create a new customer (company)
 * Note: Customer is now a company entity, not tied to user account
 */
import { v7 as uuidv7 } from 'uuid'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { CreateCustomerSchema } from '../../schemas/CustomerSchema'
import { validationHelper } from '../../helpers/ValidationHelper'

interface CreateCustomerResult {
    id: string
    registrationNumber: string
}

export class CreateCustomerUseCase {
    async execute(input: unknown): Promise<CreateCustomerResult> {
        // 1. Validate input
        const dto = validateAllOrThrow(CreateCustomerSchema, input)

        // 2. Fail fast validations
        await validationHelper.ensureCompanyUnique(dto.company)

        const { Customer, sequelize } = DB_PRIMARY

        // 3. Create customer in transaction
        const result = await sequelize.transaction(async (transaction: any) => {
            const registrationNumber = dto.registrationNumber

            // Create customer
            const customerId = uuidv7()
            await Customer.create(
                {
                    id: customerId,
                    registrationNumber,
                    company: dto.company,
                    name: dto.name,
                    email: dto.email,
                    status: dto.status,
                    phone: dto.phone || null,
                    postalCode: dto.postalCode || null,
                    fullAddress: dto.fullAddress || null,
                    otherDetails: dto.otherDetails || null,
                    externalKey: null,
                },
                { transaction }
            )

            return {
                id: customerId,
                registrationNumber,
            }
        })

        return result
    }
}

// Singleton export
export const createCustomerUseCase = new CreateCustomerUseCase()
