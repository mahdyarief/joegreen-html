/**
 * ListProjectsDropdownUseCase - Get active projects for dropdown
 * Requires CustomerId filter
 */
import { Op } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { ProjectsDropdownQuerySchema, ProjectsDropdownQueryDto } from '../../schemas/DropdownSchema'
import { STATUS } from '../../constants/AppConstants'
import { resolveDropdownPageSize } from './helpers/DropdownPageSizeHelper'

interface ProjectDropdownItem {
    id: string
    code: string
    name: string
    bsoStatus: string
    CustomerId: string
}

export class ListProjectsDropdownUseCase {
    async execute(query: unknown): Promise<ProjectDropdownItem[]> {
        const dto = validate(ProjectsDropdownQuerySchema, query) as ProjectsDropdownQueryDto
        const pageSize = resolveDropdownPageSize(dto.pageSize)

        const { Project } = DB_PRIMARY

        const where: any = {
            status: STATUS.ACTIVE, // Only active projects
            CustomerId: dto.CustomerId, // Required filter
        }

        // Keep selectors able to request only orderable Projects when needed.
        if (dto.bsoStatus) {
            where.bsoStatus = dto.bsoStatus
        }

        // Optional search by code or name
        if (dto.search) {
            where[Op.or] = [
                { code: { [Op.like]: `%${dto.search}%` } },
                { name: { [Op.like]: `%${dto.search}%` } },
            ]
        }

        const projects = await Project.findAll({
            where,
            attributes: ['id', 'code', 'name', 'bsoStatus', 'CustomerId'],
            order: [['name', 'ASC']],
            limit: pageSize,
        })

        return projects.map((p: any) => ({
            id: p.id,
            code: p.code,
            name: p.name,
            bsoStatus: p.bsoStatus,
            CustomerId: p.CustomerId,
        }))
    }
}

export const listProjectsDropdownUseCase = new ListProjectsDropdownUseCase()
