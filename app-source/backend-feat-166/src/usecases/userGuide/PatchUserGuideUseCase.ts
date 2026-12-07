import { Transaction } from 'sequelize'
import { USER_GUIDE } from '../../constants/AppConstants'
import { badRequest, entityNotFound, validationError } from '../../helpers/ErrorHelper'
import { langHelper } from '../../helpers/LangHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import {
    PatchUserGuideDto,
    PatchUserGuideSchema,
    UserGuideIdParamDto,
    UserGuideIdParamSchema,
} from '../../schemas/UserGuideSchema'
import { confirmUploadBatchUseCase, markUploadsDeletedUseCase } from '../upload'
import { userGuideRoleVisibilityHelper } from './helpers/UserGuideRoleVisibilityHelper'

interface PatchUserGuideResult {
    id: string
}

interface UserGuideUpdateData {
    title?: string
    description?: string
    PdfUploadId?: string | null
    VideoUploadId?: string | null
}

/** Applies partial User Guide changes and manages detached upload lifecycle. */
export class PatchUserGuideUseCase {
    /** Updates guide metadata and file references while keeping at least one file available. */
    async execute(params: unknown, input: unknown, accountId: string): Promise<PatchUserGuideResult> {
        const { id } = validateAllOrThrow<UserGuideIdParamDto>(UserGuideIdParamSchema, params)
        const dto = validateAllOrThrow<PatchUserGuideDto>(PatchUserGuideSchema, input)
        const guide = await DB_PRIMARY.UserGuide.findByPk(id, {
            attributes: ['id', 'title', 'description', 'PdfUploadId', 'VideoUploadId'],
        })

        if (!guide) {
            throw entityNotFound('User Guide')
        }

        // Step 1: Preserve the distinction between omitted fields, explicit null removals, and replacement IDs.
        const hasPdfField = Object.prototype.hasOwnProperty.call(dto, 'PdfUploadId')
        const hasVideoField = Object.prototype.hasOwnProperty.call(dto, 'VideoUploadId')
        const hasVisibleRolesField = Object.prototype.hasOwnProperty.call(dto, 'VisibleToRoleIds')
        const nextPdfUploadId = hasPdfField ? dto.PdfUploadId! : guide.PdfUploadId
        const nextVideoUploadId = hasVideoField ? dto.VideoUploadId! : guide.VideoUploadId

        if (!nextPdfUploadId && !nextVideoUploadId) {
            const message = langHelper.t('UserGuideFileRequired')
            throw validationError(message, [{ path: 'PdfUploadId', message }])
        }
        if (nextPdfUploadId && nextPdfUploadId === nextVideoUploadId) {
            throw badRequest('UploadIdsMustBeUnique')
        }

        if (hasVisibleRolesField) {
            await userGuideRoleVisibilityHelper.ensureEligible(dto.VisibleToRoleIds!)
        }

        const updateData: UserGuideUpdateData = {}
        if (dto.title !== undefined) updateData.title = dto.title
        if (dto.description !== undefined) updateData.description = dto.description
        if (hasPdfField && nextPdfUploadId !== guide.PdfUploadId) {
            updateData.PdfUploadId = nextPdfUploadId
        }
        if (hasVideoField && nextVideoUploadId !== guide.VideoUploadId) {
            updateData.VideoUploadId = nextVideoUploadId
        }
        const hasGuideUpdate = Object.keys(updateData).length > 0

        // Step 2: Only newly assigned uploads require confirmation; retained IDs are already confirmed.
        const newUploadIds: string[] = []
        const expectedContextByUploadId: Record<string, string> = {}
        if (updateData.PdfUploadId) {
            newUploadIds.push(updateData.PdfUploadId)
            expectedContextByUploadId[updateData.PdfUploadId] = USER_GUIDE.UPLOAD_CONTEXT.PDF
        }
        if (updateData.VideoUploadId) {
            newUploadIds.push(updateData.VideoUploadId)
            expectedContextByUploadId[updateData.VideoUploadId] = USER_GUIDE.UPLOAD_CONTEXT.VIDEO
        }

        // Step 3: Collect only uploads detached by this request so cleanup never affects retained files.
        const replacedUploadIds = Array.from(new Set([
            ...(updateData.PdfUploadId !== undefined && guide.PdfUploadId
                ? [guide.PdfUploadId]
                : []),
            ...(updateData.VideoUploadId !== undefined && guide.VideoUploadId
                ? [guide.VideoUploadId]
                : []),
        ]))

        if (!hasGuideUpdate && !hasVisibleRolesField) {
            return { id }
        }

        // Step 4: Apply the smallest safe transaction for the requested mutation.
        if (newUploadIds.length > 0) {
            await confirmUploadBatchUseCase.withTransaction(
                {
                    accountId,
                    data: { uploadIds: newUploadIds },
                    expectedContextByUploadId,
                },
                async (_prepared, transaction) => {
                    if (hasGuideUpdate) {
                        await guide.update(updateData, { transaction })
                    }
                    if (hasVisibleRolesField) {
                        await this.replaceVisibleRoles(id, dto.VisibleToRoleIds!, transaction)
                    }
                    await this.markReplacedUploadsDeleted(replacedUploadIds, transaction)
                }
            )
        } else if (replacedUploadIds.length > 0 || hasVisibleRolesField) {
            await DB_PRIMARY.sequelize.transaction(async (transaction: Transaction) => {
                if (hasGuideUpdate) {
                    await guide.update(updateData, { transaction })
                }
                if (hasVisibleRolesField) {
                    await this.replaceVisibleRoles(id, dto.VisibleToRoleIds!, transaction)
                }
                await this.markReplacedUploadsDeleted(replacedUploadIds, transaction)
            })
        } else {
            await guide.update(updateData)
        }

        return { id }
    }

    /** Marks detached uploads as deleted with one set-based upload update. */
    private async markReplacedUploadsDeleted(
        uploadIds: string[],
        transaction: Transaction
    ): Promise<void> {
        if (uploadIds.length === 0) return

        await markUploadsDeletedUseCase.execute({
            data: { uploadIds },
            transaction,
        })
    }

    /** Replaces the complete guide-role visibility set with one delete and at most one bulk insert. */
    private async replaceVisibleRoles(
        UserGuideId: string,
        roleIds: string[],
        transaction: Transaction
    ): Promise<void> {
        await DB_PRIMARY.UserGuideRole.destroy({
            where: { UserGuideId },
            transaction,
        })

        if (roleIds.length === 0) return

        await DB_PRIMARY.UserGuideRole.bulkCreate(
            roleIds.map((RoleId) => ({ UserGuideId, RoleId })),
            { transaction }
        )
    }
}

export const patchUserGuideUseCase = new PatchUserGuideUseCase()
