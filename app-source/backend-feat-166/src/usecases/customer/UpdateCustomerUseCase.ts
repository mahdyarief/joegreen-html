/**
 * UpdateCustomerUseCase - Update an existing customer (company)
 * Note: Customer is now a standalone company entity
 */
import { badRequest, entityNotFound } from '../../helpers/ErrorHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { UpdateCustomerSchema } from '../../schemas/CustomerSchema'

const CUSTOMER_ADMIN_EDITABLE_FIELDS = new Set(['otherDetails', 'status'])

function ensureOnlyCustomerAdminEditableFields(dto: Record<string, unknown>) {
    const blockedFields = Object.keys(dto).filter((field) => !CUSTOMER_ADMIN_EDITABLE_FIELDS.has(field))
    if (blockedFields.length > 0) {
        throw badRequest('CustomerAdminOnlyOtherDetailsEditable')
    }
}

export class UpdateCustomerUseCase {
    async execute(id: string, input: unknown): Promise<void> {
        // 1. Validate input
        const dto = validateAllOrThrow(UpdateCustomerSchema, input)

        const { Customer } = DB_PRIMARY

        // 2. Guard clause: check if customer exists
        const customer = await Customer.findByPk(id)
        if (!customer) {
            throw entityNotFound('Customer')
        }

        // 3. Customer SOT is BC; Customer Admin can only edit E-Ordering-owned fields.
        ensureOnlyCustomerAdminEditableFields(dto)

        // 4. Build update data
        const updateData: any = {}
        if (dto.otherDetails !== undefined) updateData.otherDetails = dto.otherDetails
        if (dto.status !== undefined) updateData.status = dto.status

        // 5. Update customer
        if (Object.keys(updateData).length > 0) {
            await customer.update(updateData)
        }
    }
}

// Singleton export
export const updateCustomerUseCase = new UpdateCustomerUseCase()
