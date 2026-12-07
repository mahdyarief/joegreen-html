import { Transaction } from 'sequelize'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { validate } from '../../helpers/ZodHelper'
import { UserGuideIdParamDto, UserGuideIdParamSchema } from '../../schemas/UserGuideSchema'
import { markUploadsDeletedUseCase } from '../upload'

/** Deletes a User Guide and transitions its files to asynchronous cleanup. */
export class DeleteUserGuideUseCase {
    /** Hard-deletes a guide and marks all of its distinct uploads for asynchronous cleanup. */
    async execute(params: unknown): Promise<void> {
        const { id } = validate<UserGuideIdParamDto>(UserGuideIdParamSchema, params)
        const guide = await DB_PRIMARY.UserGuide.findByPk(id, {
            attributes: ['id', 'PdfUploadId', 'VideoUploadId'],
        })

        if (!guide) {
            throw entityNotFound('User Guide')
        }

        const uploadIds: string[] = []
        if (guide.PdfUploadId) uploadIds.push(guide.PdfUploadId)
        if (guide.VideoUploadId && guide.VideoUploadId !== guide.PdfUploadId) {
            uploadIds.push(guide.VideoUploadId)
        }

        // Keep the guide deletion and upload lifecycle update atomic.
        await DB_PRIMARY.sequelize.transaction(async (transaction: Transaction) => {
            // The UserGuideRole rows are removed by the pivot FK's ON DELETE CASCADE.
            await guide.destroy({ transaction })
            if (uploadIds.length > 0) {
                await markUploadsDeletedUseCase.execute({
                    data: { uploadIds },
                    transaction,
                })
            }
        })
    }
}

export const deleteUserGuideUseCase = new DeleteUserGuideUseCase()
