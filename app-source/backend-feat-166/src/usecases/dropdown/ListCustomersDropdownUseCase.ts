/**
 * ListCustomersDropdownUseCase - Get active customers for dropdown
 */
import { Op } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { BaseDropdownQuerySchema, BaseDropdownQueryDto } from '../../schemas/DropdownSchema'
import { STATUS } from '../../constants/AppConstants'
import { resolveDropdownPageSize } from './helpers/DropdownPageSizeHelper'

interface CustomerDropdownItem {
    id: string
    registrationNumber: string
    company: string
    name: string
}

export class ListCustomersDropdownUseCase {
    async execute(query: unknown): Promise<CustomerDropdownItem[]> {
        const dto = validate(BaseDropdownQuerySchema, query) as BaseDropdownQueryDto
        const pageSize = resolveDropdownPageSize(dto.pageSize)

        const { Customer } = DB_PRIMARY

        const where: any = {
            status: STATUS.ACTIVE, // Only active customers
        }

        // Optional search by registrationNumber or company
        if (dto.search) {
            where[Op.or] = [
                { registrationNumber: { [Op.like]: `%${dto.search}%` } },
                { company: { [Op.like]: `%${dto.search}%` } },
            ]
        }

        const customers = await Customer.findAll({
            where,
            attributes: ['id', 'registrationNumber', 'company', 'name'],
            order: [['company', 'ASC']],
            limit: pageSize,
        })

        return customers.map((c: any) => ({
            id: c.id,
            registrationNumber: c.registrationNumber,
            company: c.company,
            name: c.name,
        }))
    }
}

export const listCustomersDropdownUseCase = new ListCustomersDropdownUseCase()
