/**
 * GetSystemSettingUseCase - Get system setting by ID
 */
import { validate } from '../../helpers/ZodHelper'
import { SystemSettingIdParamSchema } from '../../schemas/SystemSettingSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'

export class GetSystemSettingUseCase {
    async execute(params: unknown) {
        // 1. Validate ID
        const { id } = validate(SystemSettingIdParamSchema, params)

        const { SystemSetting } = DB_PRIMARY

        // 2. Find record
        const record = await SystemSetting.findByPk(id)
        if (!record) {
            throw entityNotFound('SystemSetting')
        }

        return record
    }
}

export const getSystemSettingUseCase = new GetSystemSettingUseCase()
