/**
 * CreateSystemSettingUseCase - Create a new system setting
 */
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { CreateSystemSettingSchema, CreateSystemSettingDto } from '../../schemas/SystemSettingSchema'
import { conflictError } from '../../helpers/ErrorHelper'

interface CreateSystemSettingResult {
    id: number
}

export class CreateSystemSettingUseCase {
    async execute(input: unknown): Promise<CreateSystemSettingResult> {
        // 1. Validate input
        const dto = validateAllOrThrow<CreateSystemSettingDto>(CreateSystemSettingSchema, input)

        const { SystemSetting } = DB_PRIMARY

        // 2. Check key uniqueness
        const existing = await SystemSetting.findOne({
            where: { key: dto.key },
        })
        if (existing) {
            throw conflictError('key', dto.key)
        }

        // 3. Create setting
        const record = await SystemSetting.create({
            key: dto.key,
            value: dto.value,
            valueType: dto.valueType,
            status: dto.status,
            description: dto.description || null,
        })

        return { id: record.id }
    }
}

export const createSystemSettingUseCase = new CreateSystemSettingUseCase()
