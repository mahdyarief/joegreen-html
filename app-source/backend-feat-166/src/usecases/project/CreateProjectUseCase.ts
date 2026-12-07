/**
 * CreateProjectUseCase - Legacy manual Project creation.
 *
 * Runtime note:
 * - Project creation endpoint currently returns 503 from ProjectController
 *   because Projects are managed by Business Central BSO import/sync.
 * - This manual non-BC implementation is intentionally kept dormant to reduce
 *   rollback effort if manual Project creation is re-enabled later.
 */
import { v7 as uuidv7 } from 'uuid'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { CreateProjectSchema } from '../../schemas/ProjectSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'

interface CreateProjectResult {
    id: string
    code: string
}

export class CreateProjectUseCase {
    async execute(input: unknown): Promise<CreateProjectResult> {
        const dto = validateAllOrThrow(CreateProjectSchema, input)

        const { Customer, Project, sequelize } = DB_PRIMARY

        const customer = await Customer.findByPk(dto.CustomerId)
        if (!customer) {
            throw entityNotFound('Customer')
        }

        return sequelize.transaction(async (transaction: any) => {
            const projectId = uuidv7()
            const code = dto.code

            await Project.create(
                {
                    id: projectId,
                    code,
                    name: dto.name,
                    CustomerId: dto.CustomerId,
                    status: dto.status,
                    siteAddress: dto.siteAddress,
                    postalCode: dto.postalCode ?? null,
                    shipToContact: dto.shipToContact ?? null,
                    notes: dto.notes || null,
                },
                { transaction }
            )

            return {
                id: projectId,
                code,
            }
        })
    }
}

// Singleton export
export const createProjectUseCase = new CreateProjectUseCase()
