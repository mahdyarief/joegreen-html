/**
 * ListCustomersUseCase - List customers (companies) with pagination, search, and filters
 */
import { Op, WhereOptions } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { ListCustomersQuerySchema } from '../../schemas/CustomerSchema'
import { CustomerModel } from '../../models/CustomerModel'
import { softDeleteQueryHelper } from '../../helpers/SoftDeleteQueryHelper'

interface ListCustomersResult {
    count: number
    records: CustomerModel[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListCustomersUseCase {
    async execute(query: unknown): Promise<ListCustomersResult> {
        // 1. Validate query params
        const dto = validate(ListCustomersQuerySchema, query)

        const { Customer } = DB_PRIMARY

        // 2. Build where clause
        const where: WhereOptions<CustomerModel> = {}

        // Filter by status
        if (dto.status) {
            where.status = dto.status
        }

        // Search by company, name, Customer No., or BC business registration number.
        if (dto.search) {
            ; (where as any)[Op.or] = [
                { company: { [Op.like]: `%${dto.search}%` } },
                { name: { [Op.like]: `%${dto.search}%` } },
                { registrationNumber: { [Op.like]: `%${dto.search}%` } },
                { businessRegistrationNumber: { [Op.like]: `%${dto.search}%` } },
            ]
        }

        const scopeOptions = softDeleteQueryHelper.mergeWhere(where as Record<string, unknown>, dto.deletedScope)

        // 3. Query with pagination
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        const [records, count] = await Promise.all([
            Customer.findAll({
                where: scopeOptions.where,
                paranoid: scopeOptions.paranoid,
                attributes: ['id', 'registrationNumber', 'businessRegistrationNumber', 'company', 'name', 'email', 'status', 'phone', 'externalKey', 'createdAt', 'deletedAt'],
                limit: pageSize,
                offset,
                order: [['createdAt', 'DESC']],
            }),
            Customer.count({
                where: scopeOptions.where,
                paranoid: scopeOptions.paranoid,
            }),
        ])

        const pageNum = Math.ceil(count / pageSize)

        return {
            count,
            records,
            page: dto.page,
            pageSize,
            pageNum,
        }
    }
}

// Singleton export
export const listCustomersUseCase = new ListCustomersUseCase()
