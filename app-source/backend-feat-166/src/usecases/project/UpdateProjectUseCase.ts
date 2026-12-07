/**
 * UpdateProjectUseCase - Update local-owned project fields.
 *
 * Project identity is managed from Business Central when BSO acts as Project.
 */
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { UpdateProjectSchema } from '../../schemas/ProjectSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'

interface UpdateProjectResult {
    success: boolean
}

export class UpdateProjectUseCase {
    async execute(id: string, input: unknown): Promise<UpdateProjectResult> {
        const dto = validateAllOrThrow(UpdateProjectSchema, input)
        const { Project } = DB_PRIMARY

        const project = await Project.findByPk(id)
        if (!project) {
            throw entityNotFound('Project')
        }

        // Project code becomes immutable once the project has orders.
        // Skip this lightweight existence check unless the code actually changes.
        // if (dto.code !== undefined && dto.code !== project.code) {
        //     const existingOrder = await Order.findOne({
        //         where: { ProjectId: project.id },
        //         attributes: ['id'],
        //     })

        //     if (existingOrder) {
        //         throw badRequest('ProjectCodeImmutableAfterOrder')
        //     }
        // }

        await project.update({
            status: dto.status,
            siteAddress: dto.siteAddress,
            postalCode: dto.postalCode ?? null,
            shipToContact: dto.shipToContact ?? null,
            notes: dto.notes ?? null,
        })

        return { success: true }
    }
}

// Singleton export
export const updateProjectUseCase = new UpdateProjectUseCase()
