/**
 * Permission Integration Tests
 * Covers ListPermissions and SyncPermissions use cases
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { v7 as uuidv7 } from 'uuid'
import { Op } from 'sequelize'
import { cleanTables } from '../../../setup'
import { createTestPermission, createTestPermissionsBulk, ensureBasePermissions, ensureBaseRoles } from '../../../fixtures/rbac'
import { listPermissionsUseCase, syncPermissionsUseCase } from '../../../../src/usecases/permission'
import { ACCOUNT, PERMISSION, ROLE_ID } from '../../../../src/constants/AppConstants'
import { PERMISSION_CODE, PERMISSION_REGISTRY } from '../../../../src/constants/PermissionRegistry'

const getDb = () => (global as any).DB_PRIMARY

const LIST_FILTER_SAMPLE = [
    {
        code: 'master_data.truck.read',
        name: 'Read Truck',
        description: 'Can read truck',
        audience: PERMISSION.AUDIENCE.INTERNAL,
        path: ['Master Data', 'Truck'],
    },
    {
        code: 'order.order.read',
        name: 'Read Order',
        description: null,
        audience: PERMISSION.AUDIENCE.BOTH,
        path: ['Order', 'Order Management'],
    },
    {
        code: 'customer.order.read',
        name: 'Read Customer Order',
        description: 'External only',
        audience: PERMISSION.AUDIENCE.EXTERNAL,
        path: ['Order', 'Customer'],
    },
]

describe('Permission', () => {
    beforeAll(async () => {
        await ensureBaseRoles()
    })

    afterAll(async () => {
        // Restore RBAC baseline after destructive permission tests.
        await ensureBasePermissions()
    })

    describe('ListPermissions', () => {
        describe('with shared list dataset', () => {
            beforeAll(async () => {
                await cleanTables('tb_role_permission', 'tb_permission')
                await createTestPermissionsBulk(LIST_FILTER_SAMPLE)
            })

            it('should list INTERNAL + BOTH permissions for INTERNAL roleType', async () => {
                const result = await listPermissionsUseCase.execute({
                    roleType: ACCOUNT.TYPE.INTERNAL,
                })

                expect(result.roleType).toBe(ACCOUNT.TYPE.INTERNAL)
                expect(result.permissionsFlat).toBeDefined()
                expect(result.permissionsTree).toBeDefined()
                expect(result.permissionsFlat?.length).toBe(2)
                expect(result.permissionsFlat?.some((p) => p.code === 'master_data.truck.read')).toBe(true)
                expect(result.permissionsFlat?.some((p) => p.code === 'order.order.read')).toBe(true)
                expect(result.permissionsFlat?.some((p) => p.code === 'customer.order.read')).toBe(false)
                expect(result.permissionsTree?.length).toBeGreaterThan(0)

                const truckRead = result.permissionsFlat?.find((p) => p.code === 'master_data.truck.read')
                expect(Array.isArray(truckRead?.implies)).toBe(true)
                expect(truckRead?.implies).toEqual([])
            })

            it('should list EXTERNAL + BOTH permissions for EXTERNAL roleType', async () => {
                const result = await listPermissionsUseCase.execute({
                    roleType: ACCOUNT.TYPE.EXTERNAL,
                })

                expect(result.roleType).toBe(ACCOUNT.TYPE.EXTERNAL)
                expect(result.permissionsFlat).toBeDefined()
                expect(result.permissionsTree).toBeDefined()
                expect(result.permissionsFlat?.length).toBe(2)
                expect(result.permissionsFlat?.some((p) => p.code === 'customer.order.read')).toBe(true)
                expect(result.permissionsFlat?.some((p) => p.code === 'order.order.read')).toBe(true)
                expect(result.permissionsFlat?.some((p) => p.code === 'master_data.truck.read')).toBe(false)
                expect(result.permissionsTree?.length).toBeGreaterThan(0)
            })

            it('should return flat-only payload when view=flat', async () => {
                const result = await listPermissionsUseCase.execute({
                    roleType: ACCOUNT.TYPE.INTERNAL,
                    view: 'flat',
                })

                expect(result.permissionsFlat).toBeDefined()
                expect(result.permissionsFlat?.length).toBe(2)
                expect(result.permissionsFlat?.some((p) => p.code === 'master_data.truck.read')).toBe(true)
                expect(result.permissionsTree).toBeUndefined()
            })

            it('should return tree-only payload when view=tree and include node key', async () => {
                const result = await listPermissionsUseCase.execute({
                    roleType: ACCOUNT.TYPE.INTERNAL,
                    view: 'tree',
                }) as any

                expect(result.permissionsFlat).toBeUndefined()
                expect(result.permissionsTree).toBeDefined()
                expect((result.permissionsTree || []).some((n: any) => n.key === 'master_data')).toBe(true)
            })
        })

        it('should include implies metadata in flat and tree for configured permission', async () => {
            await cleanTables('tb_role_permission', 'tb_permission')
            await syncPermissionsUseCase.execute({
                removeInUse: false,
            })

            const result = await listPermissionsUseCase.execute({
                roleType: ACCOUNT.TYPE.INTERNAL,
                view: 'both',
            }) as any

            const updateFlat = (result.permissionsFlat || []).find(
                (p: any) => p.code === 'master_data.truck.update'
            )
            expect(updateFlat).toBeTruthy()
            expect(updateFlat.implies).toEqual(['master_data.truck.read'])

            const createAnyFlat = (result.permissionsFlat || []).find(
                (p: any) => p.code === PERMISSION_CODE.ORDER.ORDER.CREATE_ANY
            )
            expect(createAnyFlat).toBeTruthy()
            expect(createAnyFlat.audience).toBe(PERMISSION.AUDIENCE.INTERNAL)
            expect(createAnyFlat.implies).toEqual([
                PERMISSION_CODE.ORDER.ORDER.READ_ANY,
                PERMISSION_CODE.MASTER_DATA.PROJECT.READ,
            ])

            const externalResult = await listPermissionsUseCase.execute({
                roleType: ACCOUNT.TYPE.EXTERNAL,
                view: 'flat',
            }) as any
            expect(
                (externalResult.permissionsFlat || []).some(
                    (p: any) => p.code === PERMISSION_CODE.ORDER.ORDER.CREATE_ANY
                )
            ).toBe(false)

            const treeNodes = result.permissionsTree || []
            const masterData = treeNodes.find((n: any) => n.key === 'master_data')
            const truckNode = (masterData?.children || []).find((n: any) => n.key === 'master_data.truck')
            const updateLeaf = (truckNode?.permissions || []).find(
                (p: any) => p.code === 'master_data.truck.update'
            )

            expect(updateLeaf).toBeTruthy()
            expect(updateLeaf.implies).toEqual(['master_data.truck.read'])
        })
    })

    describe('SyncPermissions', () => {
        beforeEach(async () => {
            await cleanTables('tb_role_permission', 'tb_permission')
        })

        it('should upsert registry into empty permission table', async () => {
            const result = await syncPermissionsUseCase.execute({
                removeInUse: false,
            })

            expect(result.totalRegistry).toBe(PERMISSION_REGISTRY.length)
            expect(result.created).toBe(PERMISSION_REGISTRY.length)
            expect(result.updated).toBe(0)
            expect(result.unchanged).toBe(0)
            expect(result.deleted).toBe(0)
            expect(result.skippedInUse).toHaveLength(0)
            expect(result.removedInUse).toHaveLength(0)
            expect(result.affectedRolePermissionRows).toBe(0)
        })

        it('publishes four internal planning permissions and their read implications', async () => {
            await syncPermissionsUseCase.execute({ removeInUse: false })
            const internal = await listPermissionsUseCase.execute({ roleType: ACCOUNT.TYPE.INTERNAL, view: 'flat' })
            const external = await listPermissionsUseCase.execute({ roleType: ACCOUNT.TYPE.EXTERNAL, view: 'flat' })
            const prefix = 'inventory.production_planning.'
            const planning = internal.permissionsFlat!.filter(permission => permission.code.startsWith(prefix))
            expect(planning.map(permission => permission.code).sort()).toEqual([
                'create', 'delete', 'read', 'update',
            ].map(action => prefix + action))
            for (const permission of planning) {
                expect(permission.audience).toBe(PERMISSION.AUDIENCE.INTERNAL)
                expect(permission.implies).toEqual(permission.code === prefix + 'read' ? [] : [prefix + 'read'])
            }
            expect(external.permissionsFlat!.some(permission => permission.code.startsWith(prefix))).toBe(false)
            expect(internal.permissionsFlat!.some(permission => permission.code === 'inventory.qr_batch.read')).toBe(true)
        })

        it('should auto-merge all INTERNAL and BOTH permissions into Admin role', async () => {
            const { Permission, RolePermission } = getDb()

            await syncPermissionsUseCase.execute({
                removeInUse: false,
            })

            const internalPermissionCount = await Permission.count({
                where: {
                    audience: {
                        [Op.in]: [ACCOUNT.TYPE.INTERNAL, PERMISSION.AUDIENCE.BOTH],
                    },
                },
            })

            const adminRolePermissionCount = await RolePermission.count({
                where: { RoleId: ROLE_ID.ADMIN },
            })
            const createAnyPermission = await Permission.findOne({
                where: { code: PERMISSION_CODE.ORDER.ORDER.CREATE_ANY },
                attributes: ['id'],
            })
            const adminCreateAnyMapping = await RolePermission.findOne({
                where: {
                    RoleId: ROLE_ID.ADMIN,
                    PermissionId: createAnyPermission?.id,
                },
            })

            expect(adminRolePermissionCount).toBeGreaterThan(0)
            expect(adminRolePermissionCount).toBe(internalPermissionCount)
            expect(adminCreateAnyMapping).toBeTruthy()
        })

        it('should skip deleting obsolete permission in use when removeInUse=false', async () => {
            const { Permission, RolePermission } = getDb()
            const obsoletePermissionId = uuidv7()

            await createTestPermission({
                id: obsoletePermissionId,
                code: 'legacy.permission.read',
                name: 'Legacy Permission',
                description: 'to be removed',
                audience: PERMISSION.AUDIENCE.INTERNAL,
                path: ['Legacy'],
            })

            await RolePermission.create({
                RoleId: ROLE_ID.ADMIN,
                PermissionId: obsoletePermissionId,
            })

            const result = await syncPermissionsUseCase.execute({
                removeInUse: false,
            })

            expect(result.skippedInUse.some((p) => p.id === obsoletePermissionId)).toBe(true)
            expect(result.removedInUse.some((p) => p.id === obsoletePermissionId)).toBe(false)

            const legacyPermission = await Permission.findByPk(obsoletePermissionId)
            const legacyRolePermission = await RolePermission.findOne({
                where: { RoleId: ROLE_ID.ADMIN, PermissionId: obsoletePermissionId },
            })

            expect(legacyPermission).not.toBeNull()
            expect(legacyRolePermission).not.toBeNull()
        })

        it('should delete obsolete permission in use when removeInUse=true', async () => {
            const { Permission, RolePermission } = getDb()
            const obsoletePermissionId = uuidv7()

            await createTestPermission({
                id: obsoletePermissionId,
                code: 'legacy.permission.manage',
                name: 'Legacy Manage Permission',
                description: 'to be removed forcefully',
                audience: PERMISSION.AUDIENCE.INTERNAL,
                path: ['Legacy'],
            })

            await RolePermission.create({
                RoleId: ROLE_ID.ADMIN,
                PermissionId: obsoletePermissionId,
            })

            const result = await syncPermissionsUseCase.execute({
                removeInUse: true,
            })

            expect(result.removedInUse.some((p) => p.id === obsoletePermissionId)).toBe(true)
            expect(result.affectedRolePermissionRows).toBeGreaterThanOrEqual(1)

            const legacyPermission = await Permission.findByPk(obsoletePermissionId)
            const legacyRolePermission = await RolePermission.findOne({
                where: { RoleId: ROLE_ID.ADMIN, PermissionId: obsoletePermissionId },
            })

            expect(legacyPermission).toBeNull()
            expect(legacyRolePermission).toBeNull()
        })
    })
})
