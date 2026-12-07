/**
 * MarkUploadDeletedUseCase
 * Soft delete upload (set status to DELETED)
 */
import { Op } from 'sequelize'
import { UploadModel } from '../../models/UploadModel'
import { UploadIdSchema, UploadIdDto } from '../../schemas/UploadSchema'
import { validate } from '../../helpers/ZodHelper'
import { UPLOAD } from '../../constants/AppConstants'
import { Transaction } from 'sequelize'

interface MarkUploadDeletedParams {
    data: unknown
    transaction?: Transaction
}

class MarkUploadDeletedUseCase {
    async execute(params: MarkUploadDeletedParams): Promise<void> {
        const { transaction } = params
        const dto = validate<UploadIdDto>(UploadIdSchema, params.data)

        await UploadModel.update(
            {
                status: UPLOAD.STATUS.DELETED,
                deletedAt: new Date(),
            },
            {
                where: {
                    id: dto.uploadId,
                    status: { [Op.ne]: UPLOAD.STATUS.DELETED },
                },
                transaction,
            }
        )
    }
}

export const markUploadDeletedUseCase = new MarkUploadDeletedUseCase()
