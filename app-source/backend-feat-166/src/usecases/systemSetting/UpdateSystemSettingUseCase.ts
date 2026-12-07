/**
 * UpdateSystemSettingUseCase - Update system setting (full update, no partial)
 */
import { Op } from 'sequelize'
import { validate, validateAllOrThrow } from '../../helpers/ZodHelper'
import {
    SystemSettingIdParamSchema,
    UpdateSystemSettingSchema,
    UpdateSystemSettingDto,
} from '../../schemas/SystemSettingSchema'
import { entityNotFound, conflictError } from '../../helpers/ErrorHelper'

interface UpdateSystemSettingResult {
    id: number
}

export class UpdateSystemSettingUseCase {
    async execute(params: unknown, body: unknown): Promise<UpdateSystemSettingResult> {
        // 1. Validate ID
        const { id } = validate(SystemSettingIdParamSchema, params)

        // 2. Validate body
        const dto = validateAllOrThrow<UpdateSystemSettingDto>(UpdateSystemSettingSchema, body)

        const { SystemSetting } = DB_PRIMARY

        // 3. Check exists
        const record = await SystemSetting.findByPk(id)
        if (!record) {
            throw entityNotFound('SystemSetting')
        }

        // 4. Check key uniqueness (exclude current)
        const existing = await SystemSetting.findOne({
            where: {
                key: dto.key,
                id: { [Op.ne]: id },
            },
        })
        if (existing) {
            throw conflictError('key', dto.key)
        }

        // 5. Update
        await record.update({
            key: dto.key,
            value: dto.value,
            valueType: dto.valueType,
            status: dto.status,
            description: dto.description || null,
        })

        return { id }
    }
}

export const updateSystemSettingUseCase = new UpdateSystemSettingUseCase()
