/**
 * ListBcResourcesDropdownUseCase - BC Resource options for Actual Resource selection.
 */
import { Op } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import {
    BcResourcesDropdownQueryDto,
    BcResourcesDropdownQuerySchema,
} from '../../schemas/DropdownSchema'
import { resolveDropdownPageSize } from './helpers/DropdownPageSizeHelper'

interface BcResourceDropdownItem {
    id: string
    value: string
    no: string
    name: string | null
    name2: string | null
    label: string
}

/**
 * Dropdown use case for BC Resources used as Actual Resource.
 */
export class ListBcResourcesDropdownUseCase {
    /**
     * List active BC Resources for Actual Resource selection.
     *
     * @param query - Dropdown search and page size.
     * @returns Resource dropdown options.
     */
    async execute(query: unknown): Promise<BcResourceDropdownItem[]> {
        const dto = validate(
            BcResourcesDropdownQuerySchema,
            query
        ) as BcResourcesDropdownQueryDto
        const pageSize = resolveDropdownPageSize(dto.pageSize)

        const { BcResource } = DB_PRIMARY

        // Step 1: only expose resources from the latest successful BC sync snapshot.
        const where: any = {
            isActiveFromBc: true,
        }

        if (dto.search) {
            where[Op.or] = [
                { no: { [Op.like]: `%${dto.search}%` } },
                { name: { [Op.like]: `%${dto.search}%` } },
                { name2: { [Op.like]: `%${dto.search}%` } },
            ]
        }

        // Step 2: return compact resource fields used by Create QR.
        const rows = await BcResource.findAll({
            where,
            attributes: ['id', 'no', 'name', 'name2'],
            order: [['no', 'ASC']],
            limit: pageSize,
        })

        return rows.map((row: any) => {
            const displayName = row.name ?? row.name2

            return {
                id: row.id,
                value: row.no,
                no: row.no,
                name: row.name ?? null,
                name2: row.name2 ?? null,
                label: displayName ? `${row.no} - ${displayName}` : row.no,
            }
        })
    }
}

export const listBcResourcesDropdownUseCase =
    new ListBcResourcesDropdownUseCase()
