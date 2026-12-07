import { v7 as uuidv7 } from 'uuid'
import { USER_GUIDE } from '../../constants/AppConstants'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { CreateUserGuideDto, CreateUserGuideSchema } from '../../schemas/UserGuideSchema'
import { confirmUploadBatchUseCase } from '../upload'
import { userGuideRoleVisibilityHelper } from './helpers/UserGuideRoleVisibilityHelper'

interface CreateUserGuideResult {
    id: string
}

/** Creates a User Guide from validated metadata and pending uploads. */
export class CreateUserGuideUseCase {
    /** Finalizes selected uploads and creates their User Guide atomically. */
    async execute(input: unknown, accountId: string): Promise<CreateUserGuideResult> {
        const dto = validateAllOrThrow<CreateUserGuideDto>(CreateUserGuideSchema, input)
        // Step 1: Build the selected upload set and its required context per file type.
        const uploadIds = [dto.PdfUploadId, dto.VideoUploadId].filter(
            (uploadId): uploadId is string => uploadId !== undefined
        )
        const expectedContextByUploadId: Record<string, string> = {}

        if (dto.PdfUploadId) {
            expectedContextByUploadId[dto.PdfUploadId] = USER_GUIDE.UPLOAD_CONTEXT.PDF
        }
        if (dto.VideoUploadId) {
            expectedContextByUploadId[dto.VideoUploadId] = USER_GUIDE.UPLOAD_CONTEXT.VIDEO
        }

        // Step 2: Fail before storage preparation when any requested visibility role is ineligible.
        await userGuideRoleVisibilityHelper.ensureEligible(dto.VisibleToRoleIds)

        // Step 3: Storage preparation runs before the transaction; all DB writes share one transaction.
        const id = uuidv7()
        await confirmUploadBatchUseCase.withTransaction(
            {
                accountId,
                data: { uploadIds },
                expectedContextByUploadId,
            },
            async (_prepared, transaction) => {
                await DB_PRIMARY.UserGuide.create(
                    {
                        id,
                        title: dto.title,
                        description: dto.description,
                        PdfUploadId: dto.PdfUploadId ?? null,
                        VideoUploadId: dto.VideoUploadId ?? null,
                    },
                    { transaction }
                )

                if (dto.VisibleToRoleIds.length > 0) {
                    await DB_PRIMARY.UserGuideRole.bulkCreate(
                        dto.VisibleToRoleIds.map((RoleId) => ({
                            UserGuideId: id,
                            RoleId,
                        })),
                        { transaction }
                    )
                }
            }
        )

        return { id }
    }
}

export const createUserGuideUseCase = new CreateUserGuideUseCase()
