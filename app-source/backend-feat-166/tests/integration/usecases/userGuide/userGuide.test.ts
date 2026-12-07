import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanTables } from '../../../setup'
import {
    assignPermissionsToRoleBulk,
    assignUserGuideVisibleRoles,
    createTestRole,
    createTestInternalAccount,
    createTestRolesBulk,
    createTestUserGuide,
    createTestUserGuideUpload,
} from '../../../fixtures'
import { mockStorageProvider } from '../../../mocks/MockStorageProvider'
import {
    createUserGuideUseCase,
    deleteUserGuideUseCase,
    getUserGuideUseCase,
    listUserGuidesUseCase,
    patchUserGuideUseCase,
} from '../../../../src/usecases/userGuide'
import userGuideRouter from '../../../../src/routes/v1/UserGuideRouter'
import dropdownRouter from '../../../../src/routes/v1/DropdownRouter'
import { USER_GUIDE } from '../../../../src/constants/AppConstants'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'
import { userGuideAccessHelper } from '../../../../src/usecases/userGuide/helpers/UserGuideAccessHelper'
import { permissionPolicyHelper } from '../../../../src/helpers/PermissionPolicyHelper'
import { v7 as uuidv7 } from 'uuid'
import { mockRedisClient } from '../../../mocks/MockRedisCache'

const PDF_CONTEXT = USER_GUIDE.UPLOAD_CONTEXT.PDF
const VIDEO_CONTEXT = USER_GUIDE.UPLOAD_CONTEXT.VIDEO

describe('User Guide use cases', () => {
    let account: { id: string }
    let otherAccount: { id: string }
    let permissionRoleIds: Record<'read' | 'externalRead' | 'create' | 'update' | 'delete' | 'none', string>
    let managerAccess: { RoleId: string; isManager: boolean }

    beforeAll(async () => {
        await cleanTables(
            'tb_user_guide_role',
            'tb_user_guide',
            'tb_upload',
            'tb_project_account',
            'tb_account'
        )
        account = await createTestInternalAccount()
        otherAccount = await createTestInternalAccount()

        const roles = await createTestRolesBulk([
            { roleType: 'INTERNAL' },
            { roleType: 'INTERNAL' },
            { roleType: 'INTERNAL' },
            { roleType: 'INTERNAL' },
            { roleType: 'INTERNAL' },
            { roleType: 'EXTERNAL' },
        ])
        const permissionCodes = PERMISSION_CODE.SETTINGS.USER_GUIDE
        const permissions = await DB_PRIMARY.Permission.findAll({
            where: { code: Object.values(permissionCodes) },
            attributes: ['id', 'code'],
        })
        const permissionIdByCode = new Map(
            permissions.map((permission) => [permission.code, permission.id])
        )
        const permissionIds = [
            permissionIdByCode.get(permissionCodes.READ),
            permissionIdByCode.get(permissionCodes.CREATE),
            permissionIdByCode.get(permissionCodes.UPDATE),
            permissionIdByCode.get(permissionCodes.DELETE),
        ]
        if (permissionIds.some((permissionId) => !permissionId)) {
            throw new Error('User Guide permission baseline is incomplete')
        }
        await assignPermissionsToRoleBulk(
            permissionIds.map((PermissionId, index) => ({
                RoleId: roles[index].id,
                PermissionId: PermissionId!,
            })).concat([
                { RoleId: roles[5].id, PermissionId: permissionIdByCode.get(permissionCodes.READ)! },
                ...roles.slice(1, 4).map((role) => ({
                    RoleId: role.id,
                    PermissionId: permissionIdByCode.get(permissionCodes.READ)!,
                })),
            ])
        )
        permissionRoleIds = {
            read: roles[0].id,
            externalRead: roles[5].id,
            create: roles[1].id,
            update: roles[2].id,
            delete: roles[3].id,
            none: roles[4].id,
        }
        managerAccess = await userGuideAccessHelper.resolve(permissionRoleIds.create)
    })

    beforeEach(async () => {
        await cleanTables('tb_user_guide_role', 'tb_user_guide', 'tb_upload')
    })

    const getPermissionMiddleware = (method: string, path: string) => {
        const routeLayer = (userGuideRouter as any).stack.find(
            (layer: any) => layer.route?.path === path && layer.route.methods[method]
        )
        if (!routeLayer) throw new Error(`Missing ${method.toUpperCase()} ${path} route`)
        return routeLayer.route.stack[1].handle
    }

    const runPermissionMiddleware = async (
        middleware: any,
        roleId: string,
        query: Record<string, unknown> = {}
    ) =>
        await new Promise<any>((resolve) => {
            middleware(
                { query } as any,
                { locals: { userActive: { RoleId: roleId } } } as any,
                (error?: any) => resolve(error)
            )
        })

    const createMappedGuide = async (
        title: string,
        roleIds: string[],
        format: 'pdf' | 'video' = 'pdf'
    ) => {
        const upload = await createTestUserGuideUpload(account.id, format, {
            status: 'CONFIRMED',
            addToStorage: false,
        })
        const guide = await createTestUserGuide({
            title,
            ...(format === 'pdf' ? { PdfUploadId: upload.id } : { VideoUploadId: upload.id }),
        })
        await assignUserGuideVisibleRoles(guide.id, roleIds)
        return guide
    }

    describe('list and detail', () => {
        it('supports real pagination, title search, and stable response projection', async () => {
            const pdf = await createTestUserGuideUpload(account.id, 'pdf', {
                status: 'CONFIRMED',
                addToStorage: false,
            })
            const otherPdf = await createTestUserGuideUpload(account.id, 'pdf', {
                status: 'CONFIRMED',
                addToStorage: false,
            })
            await createTestUserGuide({ title: 'Safety Manual', PdfUploadId: pdf.id })
            await createTestUserGuide({ title: 'Installation Manual', PdfUploadId: otherPdf.id })

            const firstPage = await listUserGuidesUseCase.execute({ page: 1, pageSize: 1 }, managerAccess)
            const secondPage = await listUserGuidesUseCase.execute({ page: 2, pageSize: 1 }, managerAccess)

            expect(firstPage).toMatchObject({ count: 2, page: 1, pageSize: 1, pageNum: 2 })
            expect(secondPage).toMatchObject({ count: 2, page: 2, pageSize: 1, pageNum: 2 })
            expect(firstPage.records).toHaveLength(1)
            expect(secondPage.records).toHaveLength(1)
            expect(firstPage.records[0].id).not.toBe(secondPage.records[0].id)

            const result = await listUserGuidesUseCase.execute({
                page: 1,
                pageSize: 1,
                search: 'Safety',
            }, managerAccess)

            expect(result).toMatchObject({ count: 1, page: 1, pageSize: 1, pageNum: 1 })
            expect(result.records).toHaveLength(1)
            expect(result.records[0]).toMatchObject({
                title: 'Safety Manual',
                PdfUpload: { id: pdf.id },
                VideoUpload: null,
            })
        })

        it.each([
            { format: 'pdf', expectedTitles: ['PDF only', 'Both'] },
            { format: 'video', expectedTitles: ['Video only', 'Both'] },
            { format: 'both', expectedTitles: ['Both'] },
        ])('applies the $format format filter', async ({ format, expectedTitles }) => {
            const confirmed = { status: 'CONFIRMED' as const, addToStorage: false }
            const pdfOnly = await createTestUserGuideUpload(account.id, 'pdf', confirmed)
            const videoOnly = await createTestUserGuideUpload(account.id, 'video', confirmed)
            const bothPdf = await createTestUserGuideUpload(account.id, 'pdf', confirmed)
            const bothVideo = await createTestUserGuideUpload(account.id, 'video', confirmed)
            await createTestUserGuide({ title: 'PDF only', PdfUploadId: pdfOnly.id })
            await createTestUserGuide({ title: 'Video only', VideoUploadId: videoOnly.id })
            await createTestUserGuide({
                title: 'Both',
                PdfUploadId: bothPdf.id,
                VideoUploadId: bothVideo.id,
            })

            const result = await listUserGuidesUseCase.execute({ format, pageSize: 20 }, managerAccess)
            expect(result.records.map((record) => record.title).sort()).toEqual(
                [...expectedTitles].sort()
            )
        })

        it('returns a guide with both fixed upload associations', async () => {
            const confirmed = { status: 'CONFIRMED' as const, addToStorage: false }
            const pdf = await createTestUserGuideUpload(account.id, 'pdf', confirmed)
            const video = await createTestUserGuideUpload(account.id, 'video', confirmed)
            const guide = await createTestUserGuide({ PdfUploadId: pdf.id, VideoUploadId: video.id })

            const result = await getUserGuideUseCase.execute({ id: guide.id }, managerAccess)
            expect(result.PdfUpload?.id).toBe(pdf.id)
            expect(result.VideoUpload?.id).toBe(video.id)
        })

        it('rejects a missing guide', async () => {
            await expect(
                getUserGuideUseCase.execute({ id: '01947b99-0000-7000-8000-000000000000' }, managerAccess)
            ).rejects.toMatchObject({ num: 404 })
        })
    })

    describe('role visibility', () => {
        it('allows C/U/D managers to read every guide regardless of mappings', async () => {
            const hidden = await createMappedGuide('Manager only', [])
            const mapped = await createMappedGuide('Mapped', [permissionRoleIds.read])

            for (const roleId of [permissionRoleIds.create, permissionRoleIds.update, permissionRoleIds.delete]) {
                const scope = await userGuideAccessHelper.resolve(roleId)
                expect(scope.isManager).toBe(true)
                const list = await listUserGuidesUseCase.execute({}, scope)
                expect(list.records.map((record) => record.id)).toEqual(expect.arrayContaining([hidden.id, mapped.id]))
                expect((await getUserGuideUseCase.execute({ id: hidden.id }, scope)).id).toBe(hidden.id)
            }
        })

        it.each([
            { audience: 'internal', roleKey: 'read' as const },
            { audience: 'external', roleKey: 'externalRead' as const },
        ])('scopes $audience read-only list and detail to mapped guides', async ({ roleKey }) => {
            const roleId = permissionRoleIds[roleKey]
            const mapped = await createMappedGuide('Visible', [roleId, permissionRoleIds.create])
            const hidden = await createMappedGuide('Hidden', [])
            const scope = await userGuideAccessHelper.resolve(roleId)

            expect(scope.isManager).toBe(false)
            const list = await listUserGuidesUseCase.execute({}, scope)
            expect(list.count).toBe(1)
            expect(list.records.map((record) => record.id)).toEqual([mapped.id])
            expect(list.records[0].VisibleToRoles).toEqual([])
            const detail = await getUserGuideUseCase.execute({ id: mapped.id }, scope)
            expect(detail.id).toBe(mapped.id)
            expect(detail.VisibleToRoles).toEqual([])
            await expect(getUserGuideUseCase.execute({ id: hidden.id }, scope))
                .rejects.toMatchObject({ num: 404 })
        })

        it('applies search, format, count and pagination within the role scope', async () => {
            const roleId = permissionRoleIds.read
            await createMappedGuide('Install PDF A', [roleId])
            await createMappedGuide('Install PDF B', [roleId])
            await createMappedGuide('Install video', [roleId], 'video')
            await createMappedGuide('Install hidden', [])
            const scope = await userGuideAccessHelper.resolve(roleId)

            const first = await listUserGuidesUseCase.execute({ search: 'Install', format: 'pdf', pageSize: 1, page: 1 }, scope)
            const second = await listUserGuidesUseCase.execute({ search: 'Install', format: 'pdf', pageSize: 1, page: 2 }, scope)
            expect(first).toMatchObject({ count: 2, pageNum: 2 })
            expect(second).toMatchObject({ count: 2, pageNum: 2 })
            expect(first.records).toHaveLength(1)
            expect(second.records).toHaveLength(1)
            expect(first.records[0].id).not.toBe(second.records[0].id)
            expect(first.records[0].title).toContain('PDF')
            expect(second.records[0].title).toContain('PDF')
        })

        it('returns active mapped roles in name and ID order, and [] for management-only', async () => {
            const guide = await createMappedGuide('Mapped', [permissionRoleIds.externalRead, permissionRoleIds.read])
            const managementOnly = await createMappedGuide('Manager only', [])
            const roles = await DB_PRIMARY.Role.findAll({
                where: { id: [permissionRoleIds.externalRead, permissionRoleIds.read] },
                attributes: ['id', 'name', 'roleType'],
            })
            const expected = roles.map((role) => ({ id: role.id, name: role.name, roleType: role.roleType }))
                .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))

            const list = await listUserGuidesUseCase.execute({}, managerAccess)
            expect(list.records.find((record) => record.id === guide.id)?.VisibleToRoles).toEqual(expected)
            expect(list.records.find((record) => record.id === managementOnly.id)?.VisibleToRoles).toEqual([])
            expect((await getUserGuideUseCase.execute({ id: guide.id }, managerAccess)).VisibleToRoles).toEqual(expected)
        })

        it('keeps list query count fixed as the page grows', async () => {
            await createMappedGuide('First', [permissionRoleIds.read])
            await createMappedGuide('Second', [permissionRoleIds.read])
            await createMappedGuide('Third', [permissionRoleIds.read])
            const querySpy = vi.spyOn(DB_PRIMARY.sequelize, 'query')
            try {
                const result = await listUserGuidesUseCase.execute({ pageSize: 10 }, managerAccess)
                expect(result.records).toHaveLength(3)
                expect(querySpy).toHaveBeenCalledTimes(3)
                const readScope = await userGuideAccessHelper.resolve(permissionRoleIds.read)
                querySpy.mockClear()
                const scopedResult = await listUserGuidesUseCase.execute({ pageSize: 10 }, readScope)
                expect(scopedResult.records).toHaveLength(3)
                expect(querySpy).toHaveBeenCalledTimes(2)
            } finally {
                querySpy.mockRestore()
            }
        })

        it('omits soft-deleted roles from the response while retaining their mapping', async () => {
            const role = await createTestRole()
            const guide = await createMappedGuide('Former audience', [role.id])
            await role.destroy()

            expect((await getUserGuideUseCase.execute({ id: guide.id }, managerAccess)).VisibleToRoles).toEqual([])
            expect(await DB_PRIMARY.UserGuideRole.count({ where: { UserGuideId: guide.id } })).toBe(1)
        })
    })

    describe('create', () => {
        it.each([
            { title: 'PDF only', withPdf: true, withVideo: false },
            { title: 'Video only', withPdf: false, withVideo: true },
            { title: 'Both', withPdf: true, withVideo: true },
        ])('creates a guide with $title', async ({ title, withPdf, withVideo }) => {
            const pdf = withPdf
                ? await createTestUserGuideUpload(account.id, 'pdf')
                : undefined
            const video = withVideo
                ? await createTestUserGuideUpload(account.id, 'video')
                : undefined
            const uploadsBeforeCreate = [pdf, video].flatMap((upload) =>
                upload ? [upload] : []
            )

            const result = await createUserGuideUseCase.execute(
                {
                    title,
                    description: `${title} description`,
                    PdfUploadId: pdf?.id,
                    VideoUploadId: video?.id,
                },
                account.id
            )

            const guide = await DB_PRIMARY.UserGuide.findByPk(result.id)
            expect(guide).toMatchObject({
                PdfUploadId: pdf?.id ?? null,
                VideoUploadId: video?.id ?? null,
            })
            const uploads = await DB_PRIMARY.Upload.findAll()
            expect(uploads.every((upload) => upload.status === 'CONFIRMED')).toBe(true)
            expect(mockStorageProvider.calls.moveFile).toHaveLength(uploadsBeforeCreate.length)
            expect(mockStorageProvider.calls.makePublic).toHaveLength(uploadsBeforeCreate.length)
            for (const upload of uploadsBeforeCreate) {
                const permanentKey = upload.objectKey.replace('temp/', 'permanent/')
                expect(mockStorageProvider.calls.moveFile).toContainEqual({
                    fromKey: upload.objectKey,
                    toKey: permanentKey,
                })
                expect(mockStorageProvider.calls.makePublic).toContain(permanentKey)
            }
        })

        it('rejects create without a file', async () => {
            await expect(
                createUserGuideUseCase.execute(
                    { title: 'Empty', description: 'No files' },
                    account.id
                )
            ).rejects.toMatchObject({ num: 422 })
        })

        it('rejects using the same upload for PDF and video', async () => {
            const upload = await createTestUserGuideUpload(account.id, 'pdf')

            await expect(
                createUserGuideUseCase.execute(
                    {
                        title: 'Invalid duplicate upload',
                        description: 'One upload cannot represent both formats',
                        PdfUploadId: upload.id,
                        VideoUploadId: upload.id,
                    },
                    account.id
                )
            ).rejects.toMatchObject({ num: 422 })

            expect(await DB_PRIMARY.UserGuide.count()).toBe(0)
            expect((await upload.reload()).status).toBe('PENDING')
        })

        it('rejects an upload with the wrong context', async () => {
            const wrongContext = await createTestUserGuideUpload(account.id, 'pdf', {
                context: VIDEO_CONTEXT,
            })
            await expect(
                createUserGuideUseCase.execute(
                    { title: 'Wrong context', description: 'Test', PdfUploadId: wrongContext.id },
                    account.id
                )
            ).rejects.toMatchObject({ num: 400 })
            expect(await DB_PRIMARY.UserGuide.count()).toBe(0)
        })

        it('rejects an upload owned by another account', async () => {
            const foreignUpload = await createTestUserGuideUpload(otherAccount.id, 'pdf')
            await expect(
                createUserGuideUseCase.execute(
                    { title: 'Foreign', description: 'Test', PdfUploadId: foreignUpload.id },
                    account.id
                )
            ).rejects.toMatchObject({ num: 403 })
            expect(await DB_PRIMARY.UserGuide.count()).toBe(0)
        })

        it('rejects an upload whose object is missing from storage', async () => {
            const missingObject = await createTestUserGuideUpload(account.id, 'pdf', {
                addToStorage: false,
            })
            await expect(
                createUserGuideUseCase.execute(
                    { title: 'Missing', description: 'Test', PdfUploadId: missingObject.id },
                    account.id
                )
            ).rejects.toMatchObject({ num: 400 })
            expect(await DB_PRIMARY.UserGuide.count()).toBe(0)
        })

        it('rolls back upload confirmation when creating the guide fails', async () => {
            const pendingPdf = await createTestUserGuideUpload(account.id, 'pdf')
            const tempObjectKey = pendingPdf.objectKey
            const existingGuide = await createTestUserGuide({ PdfUploadId: pendingPdf.id })

            await expect(
                createUserGuideUseCase.execute(
                    {
                        title: 'Duplicate association',
                        description: 'Must fail atomically',
                        PdfUploadId: pendingPdf.id,
                    },
                    account.id
                )
            ).rejects.toBeTruthy()

            expect(await DB_PRIMARY.UserGuide.count()).toBe(1)
            expect(await DB_PRIMARY.UserGuide.findByPk(existingGuide.id)).not.toBeNull()
            expect(await pendingPdf.reload()).toMatchObject({
                status: 'PENDING',
                objectKey: tempObjectKey,
            })
        })
    })

    describe('visibility writes and validation', () => {
        it('creates an omitted visibility set as management-only', async () => {
            const pdf = await createTestUserGuideUpload(account.id, 'pdf')
            const result = await createUserGuideUseCase.execute({
                title: 'Management only', description: 'Internal guide', PdfUploadId: pdf.id,
            }, account.id)

            expect(await DB_PRIMARY.UserGuideRole.count({ where: { UserGuideId: result.id } })).toBe(0)
            expect((await getUserGuideUseCase.execute({ id: result.id }, managerAccess)).VisibleToRoles).toEqual([])
        })

        it('creates all visibility mappings in one batch', async () => {
            const pdf = await createTestUserGuideUpload(account.id, 'pdf')
            const roleIds = [permissionRoleIds.read, permissionRoleIds.externalRead]
            const insertSpy = vi.spyOn(DB_PRIMARY.UserGuideRole, 'bulkCreate')
            try {
                const result = await createUserGuideUseCase.execute({
                    title: 'Shared guide', description: 'For two roles', PdfUploadId: pdf.id,
                    VisibleToRoleIds: roleIds,
                }, account.id)

                expect(insertSpy).toHaveBeenCalledTimes(1)
                const mappings = await DB_PRIMARY.UserGuideRole.findAll({ where: { UserGuideId: result.id } })
                expect(mappings.map((mapping) => mapping.RoleId).sort()).toEqual([...roleIds].sort())
            } finally {
                insertSpy.mockRestore()
            }
        })

        it.each([
            { caseName: 'malformed UUID', ids: (_id: string) => ['not-a-uuid'], status: 422 },
            { caseName: 'duplicate', ids: (id: string) => [id, id], status: 422 },
            { caseName: 'over limit', ids: (id: string) => [id, ...Array.from({ length: 100 }, () => uuidv7())], status: 422 },
            { caseName: 'missing', ids: (_id: string) => [uuidv7()], status: 404 },
            { caseName: 'no READ permission', ids: (_id: string) => [permissionRoleIds.none], status: 400 },
        ])('rejects $caseName visibility input before storage finalization', async ({ ids, status }) => {
            const pdf = await createTestUserGuideUpload(account.id, 'pdf')
            await expect(createUserGuideUseCase.execute({
                title: 'Invalid visibility', description: 'Must not save', PdfUploadId: pdf.id,
                VisibleToRoleIds: ids(permissionRoleIds.read),
            }, account.id)).rejects.toMatchObject({ num: status })

            expect(await DB_PRIMARY.UserGuide.count()).toBe(0)
            expect((await pdf.reload()).status).toBe('PENDING')
            expect(mockStorageProvider.calls.moveFile).toHaveLength(0)
        })

        it('rejects a soft-deleted visible role', async () => {
            const role = await createTestRole()
            await role.destroy()
            const pdf = await createTestUserGuideUpload(account.id, 'pdf')

            await expect(createUserGuideUseCase.execute({
                title: 'Inactive role', description: 'Must not save', PdfUploadId: pdf.id,
                VisibleToRoleIds: [role.id],
            }, account.id)).rejects.toMatchObject({ num: 404 })
            expect((await pdf.reload()).status).toBe('PENDING')
        })

        it('rolls back guide creation when visibility insertion fails', async () => {
            const pdf = await createTestUserGuideUpload(account.id, 'pdf')
            const insertSpy = vi.spyOn(DB_PRIMARY.UserGuideRole, 'bulkCreate')
                .mockRejectedValueOnce(new Error('pivot insert failed'))
            try {
                await expect(createUserGuideUseCase.execute({
                    title: 'Atomic create', description: 'Must roll back', PdfUploadId: pdf.id,
                    VisibleToRoleIds: [permissionRoleIds.read],
                }, account.id)).rejects.toThrow('pivot insert failed')
            } finally {
                insertSpy.mockRestore()
            }

            expect(await DB_PRIMARY.UserGuide.count()).toBe(0)
            expect(await DB_PRIMARY.UserGuideRole.count()).toBe(0)
            expect((await pdf.reload()).status).toBe('PENDING')
        })

        it('keeps mappings when PATCH omits VisibleToRoleIds', async () => {
            const guide = await createMappedGuide('Original', [permissionRoleIds.read])
            await patchUserGuideUseCase.execute({ id: guide.id }, { title: 'Updated' }, account.id)

            expect((await guide.reload()).title).toBe('Updated')
            expect((await DB_PRIMARY.UserGuideRole.findAll({ where: { UserGuideId: guide.id } }))
                .map((mapping) => mapping.RoleId)).toEqual([permissionRoleIds.read])
        })

        it('clears visibility with [] using one set-based delete', async () => {
            const guide = await createMappedGuide('Shared', [permissionRoleIds.read, permissionRoleIds.externalRead])
            const deleteSpy = vi.spyOn(DB_PRIMARY.UserGuideRole, 'destroy')
            try {
                await patchUserGuideUseCase.execute({ id: guide.id }, { VisibleToRoleIds: [] }, account.id)
                expect(deleteSpy).toHaveBeenCalledTimes(1)
            } finally {
                deleteSpy.mockRestore()
            }
            expect(await DB_PRIMARY.UserGuideRole.count({ where: { UserGuideId: guide.id } })).toBe(0)
            expect((await getUserGuideUseCase.execute({ id: guide.id }, managerAccess)).VisibleToRoles).toEqual([])
        })

        it('replaces the complete visibility set transactionally', async () => {
            const guide = await createMappedGuide('Shared', [permissionRoleIds.read])
            await patchUserGuideUseCase.execute({ id: guide.id }, {
                VisibleToRoleIds: [permissionRoleIds.externalRead],
            }, account.id)

            const mappings = await DB_PRIMARY.UserGuideRole.findAll({ where: { UserGuideId: guide.id } })
            expect(mappings.map((mapping) => mapping.RoleId)).toEqual([permissionRoleIds.externalRead])
        })

        it('rolls back metadata, file and mappings when PATCH visibility insertion fails', async () => {
            const currentPdf = await createTestUserGuideUpload(account.id, 'pdf', {
                status: 'CONFIRMED', addToStorage: false,
            })
            const pendingVideo = await createTestUserGuideUpload(account.id, 'video')
            const guide = await createTestUserGuide({ title: 'Original', PdfUploadId: currentPdf.id })
            await assignUserGuideVisibleRoles(guide.id, [permissionRoleIds.read])
            const insertSpy = vi.spyOn(DB_PRIMARY.UserGuideRole, 'bulkCreate')
                .mockRejectedValueOnce(new Error('pivot insert failed'))
            try {
                await expect(patchUserGuideUseCase.execute({ id: guide.id }, {
                    title: 'Changed', VideoUploadId: pendingVideo.id,
                    VisibleToRoleIds: [permissionRoleIds.externalRead],
                }, account.id)).rejects.toThrow('pivot insert failed')
            } finally {
                insertSpy.mockRestore()
            }

            expect(await guide.reload()).toMatchObject({ title: 'Original', PdfUploadId: currentPdf.id, VideoUploadId: null })
            expect((await pendingVideo.reload()).status).toBe('PENDING')
            expect((await currentPdf.reload()).status).toBe('CONFIRMED')
            const mappings = await DB_PRIMARY.UserGuideRole.findAll({ where: { UserGuideId: guide.id } })
            expect(mappings.map((mapping) => mapping.RoleId)).toEqual([permissionRoleIds.read])
        })

        it('preserves metadata, file and mappings when PATCH selects a role without READ', async () => {
            const guide = await createMappedGuide('Original', [permissionRoleIds.read])
            const replacementVideo = await createTestUserGuideUpload(account.id, 'video')

            await expect(patchUserGuideUseCase.execute({ id: guide.id }, {
                title: 'Changed', VideoUploadId: replacementVideo.id,
                VisibleToRoleIds: [permissionRoleIds.none],
            }, account.id)).rejects.toMatchObject({ num: 400 })

            expect(await guide.reload()).toMatchObject({ title: 'Original', VideoUploadId: null })
            expect((await replacementVideo.reload()).status).toBe('PENDING')
            expect((await DB_PRIMARY.UserGuideRole.findAll({ where: { UserGuideId: guide.id } }))
                .map((mapping) => mapping.RoleId)).toEqual([permissionRoleIds.read])
            expect(mockStorageProvider.calls.moveFile).toHaveLength(0)
        })

        it('makes stored visibility dormant without READ and effective when READ returns', async () => {
            const roleId = permissionRoleIds.externalRead
            const guide = await createMappedGuide('Permission lifecycle', [roleId])
            const readPermission = await DB_PRIMARY.Permission.findOne({
                where: { code: PERMISSION_CODE.SETTINGS.USER_GUIDE.READ },
                attributes: ['id'],
            })
            if (!readPermission) throw new Error('READ permission baseline missing')
            const readMiddleware = getPermissionMiddleware('get', '/user-guides')

            try {
                expect(await runPermissionMiddleware(readMiddleware, roleId)).toBeUndefined()
                await DB_PRIMARY.RolePermission.destroy({
                    where: { RoleId: roleId, PermissionId: readPermission.id },
                })
                mockRedisClient._reset()
                expect(await runPermissionMiddleware(readMiddleware, roleId)).toMatchObject({ num: 403 })
                expect(await DB_PRIMARY.UserGuideRole.count({ where: { UserGuideId: guide.id, RoleId: roleId } })).toBe(1)
            } finally {
                await DB_PRIMARY.RolePermission.findOrCreate({
                    where: { RoleId: roleId, PermissionId: readPermission.id },
                    defaults: { RoleId: roleId, PermissionId: readPermission.id },
                })
                mockRedisClient._reset()
            }

            expect(await runPermissionMiddleware(readMiddleware, roleId)).toBeUndefined()
            const scope = await userGuideAccessHelper.resolve(roleId)
            expect((await getUserGuideUseCase.execute({ id: guide.id }, scope)).id).toBe(guide.id)
        })
    })

    describe('patch', () => {
        it('updates metadata without touching the current upload', async () => {
            const pdf = await createTestUserGuideUpload(account.id, 'pdf', {
                status: 'CONFIRMED',
                addToStorage: false,
            })
            const guide = await createTestUserGuide({ PdfUploadId: pdf.id })

            await patchUserGuideUseCase.execute(
                { id: guide.id },
                { title: 'Updated title', description: 'Updated description' },
                account.id
            )

            expect(await guide.reload()).toMatchObject({
                title: 'Updated title',
                description: 'Updated description',
                PdfUploadId: pdf.id,
            })
            expect((await pdf.reload()).status).toBe('CONFIRMED')
        })

        it('adds a missing file without touching the existing file', async () => {
            const pdf = await createTestUserGuideUpload(account.id, 'pdf', {
                status: 'CONFIRMED',
                addToStorage: false,
            })
            const video = await createTestUserGuideUpload(account.id, 'video')
            const guide = await createTestUserGuide({ PdfUploadId: pdf.id })

            await patchUserGuideUseCase.execute(
                { id: guide.id },
                { VideoUploadId: video.id },
                account.id
            )

            expect(await guide.reload()).toMatchObject({
                PdfUploadId: pdf.id,
                VideoUploadId: video.id,
            })
            expect((await video.reload()).status).toBe('CONFIRMED')
            expect((await pdf.reload()).status).toBe('CONFIRMED')
        })

        it('treats assigning the current upload ID as a no-op', async () => {
            const pdf = await createTestUserGuideUpload(account.id, 'pdf', {
                status: 'CONFIRMED',
                addToStorage: false,
            })
            const guide = await createTestUserGuide({ PdfUploadId: pdf.id })

            await patchUserGuideUseCase.execute(
                { id: guide.id },
                { PdfUploadId: pdf.id },
                account.id
            )

            expect((await guide.reload()).PdfUploadId).toBe(pdf.id)
            expect((await pdf.reload()).status).toBe('CONFIRMED')
            expect(mockStorageProvider.calls.moveFile).toHaveLength(0)
        })

        it('replaces and removes files, marking old uploads DELETED in batch', async () => {
            const confirmed = { status: 'CONFIRMED' as const, addToStorage: false }
            const oldPdf = await createTestUserGuideUpload(account.id, 'pdf', confirmed)
            const oldVideo = await createTestUserGuideUpload(account.id, 'video', confirmed)
            const newPdf = await createTestUserGuideUpload(account.id, 'pdf')
            const guide = await createTestUserGuide({
                PdfUploadId: oldPdf.id,
                VideoUploadId: oldVideo.id,
            })
            const uploadUpdateSpy = vi.spyOn(DB_PRIMARY.Upload, 'update')

            await patchUserGuideUseCase.execute(
                { id: guide.id },
                { PdfUploadId: newPdf.id, VideoUploadId: null },
                account.id
            )

            expect(await guide.reload()).toMatchObject({
                PdfUploadId: newPdf.id,
                VideoUploadId: null,
            })
            const [deletedPdf, deletedVideo] = await Promise.all([oldPdf.reload(), oldVideo.reload()])
            expect(deletedPdf.status).toBe('DELETED')
            expect(deletedVideo.status).toBe('DELETED')
            expect(uploadUpdateSpy).toHaveBeenCalledTimes(1)
            uploadUpdateSpy.mockRestore()
        })

        it('rolls back association changes when patching the guide fails', async () => {
            const confirmed = { status: 'CONFIRMED' as const, addToStorage: false }
            const currentPdf = await createTestUserGuideUpload(account.id, 'pdf', confirmed)
            const pendingPdf = await createTestUserGuideUpload(account.id, 'pdf')
            const pendingTempObjectKey = pendingPdf.objectKey
            const targetGuide = await createTestUserGuide({ PdfUploadId: currentPdf.id })
            await createTestUserGuide({ PdfUploadId: pendingPdf.id })

            await expect(
                patchUserGuideUseCase.execute(
                    { id: targetGuide.id },
                    { PdfUploadId: pendingPdf.id },
                    account.id
                )
            ).rejects.toBeTruthy()

            expect(await targetGuide.reload()).toMatchObject({ PdfUploadId: currentPdf.id })
            expect((await currentPdf.reload()).status).toBe('CONFIRMED')
            expect(await pendingPdf.reload()).toMatchObject({
                status: 'PENDING',
                objectKey: pendingTempObjectKey,
            })
        })

        it.each([
            { failure: 'wrong context', expectedStatus: 400 },
            { failure: 'wrong ownership', expectedStatus: 403 },
            { failure: 'missing storage object', expectedStatus: 400 },
        ])('preserves the current file when replacement has $failure', async ({
            failure,
            expectedStatus,
        }) => {
            const currentPdf = await createTestUserGuideUpload(account.id, 'pdf', {
                status: 'CONFIRMED',
                addToStorage: false,
            })
            const replacementAccountId = failure === 'wrong ownership' ? otherAccount.id : account.id
            const replacementPdf = await createTestUserGuideUpload(replacementAccountId, 'pdf', {
                context: failure === 'wrong context' ? VIDEO_CONTEXT : PDF_CONTEXT,
                addToStorage: failure !== 'missing storage object',
            })
            const guide = await createTestUserGuide({ PdfUploadId: currentPdf.id })
            await assignUserGuideVisibleRoles(guide.id, [permissionRoleIds.read])

            await expect(
                patchUserGuideUseCase.execute(
                    { id: guide.id },
                    { title: 'Should not change', PdfUploadId: replacementPdf.id, VisibleToRoleIds: [permissionRoleIds.externalRead] },
                    account.id
                )
            ).rejects.toMatchObject({ num: expectedStatus })

            const unchangedGuide = await guide.reload()
            expect(unchangedGuide.PdfUploadId).toBe(currentPdf.id)
            expect(unchangedGuide.title).not.toBe('Should not change')
            expect((await DB_PRIMARY.UserGuideRole.findAll({ where: { UserGuideId: guide.id } }))
                .map((mapping) => mapping.RoleId)).toEqual([permissionRoleIds.read])
            expect((await currentPdf.reload()).status).toBe('CONFIRMED')
            expect((await replacementPdf.reload()).status).toBe('PENDING')
            expect(mockStorageProvider.calls.moveFile).toHaveLength(0)
        })

        it('rejects removing the last file and preserves the guide', async () => {
            const pdf = await createTestUserGuideUpload(account.id, 'pdf', {
                status: 'CONFIRMED',
                addToStorage: false,
            })
            const guide = await createTestUserGuide({ PdfUploadId: pdf.id })

            await expect(
                patchUserGuideUseCase.execute(
                    { id: guide.id },
                    { PdfUploadId: null },
                    account.id
                )
            ).rejects.toMatchObject({ num: 422 })
            expect((await guide.reload()).PdfUploadId).toBe(pdf.id)
            expect((await pdf.reload()).status).toBe('CONFIRMED')
        })

        it('rejects a missing guide', async () => {
            await expect(
                patchUserGuideUseCase.execute(
                    { id: '01947b99-0000-7000-8000-000000000000' },
                    { title: 'Missing' },
                    account.id
                )
            ).rejects.toMatchObject({ num: 404 })
        })
    })

    describe('delete', () => {
        it('hard-deletes the guide and batch marks both uploads DELETED', async () => {
            const confirmed = { status: 'CONFIRMED' as const, addToStorage: false }
            const pdf = await createTestUserGuideUpload(account.id, 'pdf', confirmed)
            const video = await createTestUserGuideUpload(account.id, 'video', confirmed)
            const guide = await createTestUserGuide({ PdfUploadId: pdf.id, VideoUploadId: video.id })
            await assignUserGuideVisibleRoles(guide.id, [permissionRoleIds.read, permissionRoleIds.externalRead])
            const uploadUpdateSpy = vi.spyOn(DB_PRIMARY.Upload, 'update')

            await deleteUserGuideUseCase.execute({ id: guide.id })

            expect(await DB_PRIMARY.UserGuide.findByPk(guide.id)).toBeNull()
            expect(await DB_PRIMARY.UserGuideRole.count({ where: { UserGuideId: guide.id } })).toBe(0)
            const [deletedPdf, deletedVideo] = await Promise.all([pdf.reload(), video.reload()])
            expect(deletedPdf.status).toBe('DELETED')
            expect(deletedVideo.status).toBe('DELETED')
            expect(uploadUpdateSpy).toHaveBeenCalledTimes(1)
            expect(mockStorageProvider.calls.deleteFile).toHaveLength(0)
            uploadUpdateSpy.mockRestore()
        })

        it('rejects a missing guide', async () => {
            await expect(
                deleteUserGuideUseCase.execute({
                    id: '01947b99-0000-7000-8000-000000000000',
                })
            ).rejects.toMatchObject({ num: 404 })
        })
    })

    describe('RBAC route wiring', () => {
        it.each([
            { audience: 'internal', roleKey: 'read' as const },
            { audience: 'external', roleKey: 'externalRead' as const },
        ])('denies User Guide writes to $audience READ-only roles', async ({ roleKey }) => {
            const roleId = permissionRoleIds[roleKey]
            const writeRoutes = [
                { method: 'post', path: '/user-guides' },
                { method: 'patch', path: '/user-guides/:id' },
                { method: 'delete', path: '/user-guides/:id' },
            ]

            for (const route of writeRoutes) {
                const middleware = getPermissionMiddleware(route.method, route.path)
                await expect(runPermissionMiddleware(middleware, roleId))
                    .resolves.toMatchObject({ num: 403 })
            }
        })

        it('requires User Guide C/U/D to filter the role dropdown by permission', async () => {
            const routeLayer = (dropdownRouter as any).stack.find(
                (layer: any) => layer.route?.path === '/dropdown/roles' && layer.route.methods.get
            )
            if (!routeLayer) throw new Error('Missing GET /dropdown/roles route')
            const guard = routeLayer.route.stack[1].handle
            const filteredQuery = { permissionCode: PERMISSION_CODE.SETTINGS.USER_GUIDE.READ }

            expect(await runPermissionMiddleware(guard, permissionRoleIds.read)).toBeUndefined()
            expect(await runPermissionMiddleware(guard, permissionRoleIds.read, { permissionCode: '' })).toBeUndefined()
            expect(await runPermissionMiddleware(guard, permissionRoleIds.read, filteredQuery))
                .toMatchObject({ num: 403 })
            expect(await runPermissionMiddleware(guard, permissionRoleIds.none, filteredQuery))
                .toMatchObject({ num: 403 })

            for (const roleId of [permissionRoleIds.create, permissionRoleIds.update, permissionRoleIds.delete]) {
                expect(await runPermissionMiddleware(guard, roleId, filteredQuery)).toBeUndefined()
            }
        })

        it('allows the READ permission in external role policy', async () => {
            const permission = await DB_PRIMARY.Permission.findOne({
                where: { code: PERMISSION_CODE.SETTINGS.USER_GUIDE.READ },
                attributes: ['id', 'code', 'audience'],
            })
            expect(permission?.audience).toBe('BOTH')
            expect(() => permissionPolicyHelper.validateAudience('EXTERNAL', [permission!])).not.toThrow()
        })

        it('uses the matching permission for every User Guide route', async () => {
            const routes = [
                { method: 'get', path: '/user-guides', permission: 'read' as const },
                { method: 'get', path: '/user-guides/:id', permission: 'read' as const },
                { method: 'post', path: '/user-guides', permission: 'create' as const },
                { method: 'patch', path: '/user-guides/:id', permission: 'update' as const },
                { method: 'delete', path: '/user-guides/:id', permission: 'delete' as const },
            ]

            for (const route of routes) {
                const middleware = getPermissionMiddleware(route.method, route.path)
                await expect(
                    runPermissionMiddleware(middleware, permissionRoleIds[route.permission])
                ).resolves.toBeUndefined()
                await expect(
                    runPermissionMiddleware(middleware, permissionRoleIds.none)
                ).resolves.toMatchObject({ num: 403 })
            }
        })
    })
})
