/**
 * MarkUploadsDeletedUseCase
 * Soft delete many uploads (set status to DELETED).
 */
import { Op, Transaction } from 'sequelize'
import { UploadModel } from '../../models/UploadModel'
import { MarkUploadsDeletedSchema, MarkUploadsDeletedDto } from '../../schemas/UploadSchema'
import { validate } from '../../helpers/ZodHelper'
import { UPLOAD } from '../../constants/AppConstants'

interface MarkUploadsDeletedParams {
    data: unknown
    transaction?: Transaction
}

class MarkUploadsDeletedUseCase {
    /**
     * Mark multiple uploads as DELETED in one set-based update query.
     */
    async execute(params: MarkUploadsDeletedParams): Promise<void> {
        const { transaction } = params
        const dto = validate<MarkUploadsDeletedDto>(MarkUploadsDeletedSchema, params.data)

        await UploadModel.update(
            {
                status: UPLOAD.STATUS.DELETED,
                deletedAt: new Date(),
            },
            {
                where: {
                    id: {
                        [Op.in]: dto.uploadIds,
                    },
                    status: { [Op.ne]: UPLOAD.STATUS.DELETED },
                },
                transaction,
            }
        )
    }
}

export const markUploadsDeletedUseCase = new MarkUploadsDeletedUseCase()

