/**
 * GetSystemSettingByKeyUseCase - Get system setting by key
 */
import { validate } from '../../helpers/ZodHelper'
import { SystemSettingKeyParamSchema } from '../../schemas/SystemSettingSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'

export class GetSystemSettingByKeyUseCase {
    async execute(params: unknown) {
        // 1. Validate key
        const { key } = validate(SystemSettingKeyParamSchema, params)

        const { SystemSetting } = DB_PRIMARY

        // 2. Find record
        const record = await SystemSetting.findOne({ where: { key } })
        if (!record) {
            throw entityNotFound('SystemSetting')
        }

        return record
    }
}

export const getSystemSettingByKeyUseCase = new GetSystemSettingByKeyUseCase()
