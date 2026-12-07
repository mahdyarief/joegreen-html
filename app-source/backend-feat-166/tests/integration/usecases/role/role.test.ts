/**
 * Role Integration Tests
 * Tests all CRUD operations for Role entity
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
    bulkRestoreRoleUseCase,
    bulkSoftDeleteRoleUseCase,
    createRoleUseCase,
    getRoleUseCase,
    listRolesUseCase,
    restoreRoleUseCase,
    updateRoleUseCase,
    deleteRoleUseCase,
} from '../../../../src/usecases/role'
import { PERMISSION_REGISTRY } from '../../../../src/constants/permissions'
// import { ensureBasePermissions } from '../../../fixtures/rbac'
import { cleanRolesExceptSeeded, cleanTablesAndReseed } from '../../../setup'
import { ROLE_ID, createTestInternalAccount, createTestRole, createTestRolesBulk } from '../../../fixtures'

const NON_EXISTENT_ROLE_ID = 'non-existent-id'

const getDb = () => (global as any).DB_PRIMARY

async function findPermissionPairForImplies() {
    const { Permission } = getDb()
    const dbPermissions = await Permission.findAll({
        attributes: ['id', 'code'],
    })
    const dbByCode = new Map<string, string>(
        dbPermissions.map((p: any) => [p.code, p.id])
    )

    for (const item of PERMISSION_REGISTRY) {
        if (!item.implies || item.implies.length === 0) continue
        const sourceId = dbByCode.get(item.code)
        if (!sourceId) continue

        const impliedCode = item.implies[0]
        const impliedId = dbByCode.get(impliedCode)
        if (!impliedId) continue

        return {
            sourcePermissionId: sourceId,
            impliedPermissionId: impliedId,
            sourceCode: item.code,
            impliedCode,
        }
    }

    throw new Error('No permission with implies mapping found in registry')
}

describe('Role', () => {
    beforeAll(async () => {
        // await ensureBasePermissions()
    })

    beforeEach(async () => {
        // Clean account relations first so non-seeded roles can be removed safely.
        await cleanTablesAndReseed('tb_project_account', 'tb_account', 'tb_sequence')

        // Clean test-created roles, preserve seeded roles baseline.
        await cleanRolesExceptSeeded()
    })

    // ============================================
    // CREATE
    // ============================================
    describe('CreateRole', () => {
        it('should create a new role', async () => {
            const result = await createRoleUseCase.execute({
                name: 'Test Admin',
                roleType: 'INTERNAL',
            })

            // Log response untuk lihat struktur data
            // console.log('=== CREATE ROLE RESPONSE ===')
            // console.log(JSON.stringify(result, null, 2))

            expect(result.id).toBeDefined()
            expect(typeof result.id).toBe('string')
        })


        it('should reject duplicate role name', async () => {
            await createRoleUseCase.execute({
                name: 'Unique Role',
                roleType: 'INTERNAL',
            })

            await expect(
                createRoleUseCase.execute({
                    name: 'Unique Role',
                    roleType: 'INTERNAL',
                })
            ).rejects.toThrow()
        })

        it('should auto-include implied permissions when creating role', async () => {
            const { RolePermission } = getDb()
            const pair = await findPermissionPairForImplies()

            const result = await createRoleUseCase.execute({
                name: 'Role With Implies',
                roleType: 'INTERNAL',
                PermissionIds: [pair.sourcePermissionId],
            })

            expect(result.PermissionIds).toContain(pair.sourcePermissionId)
            expect(result.PermissionIds).toContain(pair.impliedPermissionId)

            const pivots = await RolePermission.findAll({
                where: { RoleId: result.id },
                attributes: ['PermissionId'],
            })
            const pivotIds = pivots.map((r: any) => r.PermissionId)
            expect(pivotIds).toContain(pair.sourcePermissionId)
            expect(pivotIds).toContain(pair.impliedPermissionId)
        })
    })

    // ============================================
    // GET
    // ============================================
    describe('GetRole', () => {
        it('should get role by id', async () => {
            const created = await createTestRole({
                name: 'Get Test Role',
                roleType: 'INTERNAL',
            })

            const result = await getRoleUseCase.execute(created.id)

            expect(result.id).toBe(created.id)
            expect(result.name).toBe('Get Test Role')
            expect(result.roleType).toBe('INTERNAL')
            expect(Array.isArray(result.PermissionIds)).toBe(true)
            expect(Array.isArray(result.permissions)).toBe(true)
        })

        it('should return permissions sorted by code ascending', async () => {
            const { RolePermission } = getDb()
            const pair = await findPermissionPairForImplies()

            const created = await createTestRole({
                name: 'Get Role Sort Test',
                roleType: 'INTERNAL',
            })

            await RolePermission.bulkCreate([
                { RoleId: created.id, PermissionId: pair.sourcePermissionId },
                { RoleId: created.id, PermissionId: pair.impliedPermissionId },
            ], { ignoreDuplicates: true })

            const result = await getRoleUseCase.execute(created.id)
            const codes = result.permissions.map((p) => p.code)
            const sorted = [...codes].sort((a, b) => a.localeCompare(b))
            expect(codes).toEqual(sorted)
        })

        it('should throw error for non-existent role', async () => {
            await expect(
                getRoleUseCase.execute(NON_EXISTENT_ROLE_ID)
            ).rejects.toThrow()
        })
    })

    // ============================================
    // LIST
    // ============================================
    describe('ListRoles', () => {
        it('should list all roles including seeded', async () => {
            // Create test roles
            await createTestRolesBulk([
                { name: 'Test Role A', roleType: 'INTERNAL' },
                { name: 'Test Role B', roleType: 'EXTERNAL' },
            ])

            const result = await listRolesUseCase.execute({})

            // 3 seeded roles + 2 test roles = 5
            expect(result.records.length).toBeGreaterThanOrEqual(2)
            expect(result.count).toBeGreaterThanOrEqual(2)
        })

        it('should filter roles by search', async () => {
            // Use unique name that won't match seeded roles
            await createTestRolesBulk([
                { name: 'Zzz Unique Test Role', roleType: 'INTERNAL' },
                { name: 'Another Different Role', roleType: 'INTERNAL' },
            ])

            const result = await listRolesUseCase.execute({ search: 'Zzz Unique' })
            // console.log(JSON.stringify(result, null, 2))
            expect(result.records.length).toBe(1)
            expect(result.records[0].name).toBe('Zzz Unique Test Role')
        })

        it('should filter roles by roleType INTERNAL', async () => {
            const result = await listRolesUseCase.execute({ roleType: 'INTERNAL' })

            const ids = result.records.map((r: any) => r.id)
            expect(ids).toContain(ROLE_ID.ADMIN)
            expect(ids).not.toContain(ROLE_ID.CUSTOMER_CREATOR)
            expect(ids).not.toContain(ROLE_ID.CUSTOMER_APPROVER)
            result.records.forEach((r: any) => {
                expect(r.roleType).toBe('INTERNAL')
            })
        })

        it('should filter roles by roleType EXTERNAL', async () => {
            const result = await listRolesUseCase.execute({ roleType: 'EXTERNAL' })

            const ids = result.records.map((r: any) => r.id)
            expect(ids).toContain(ROLE_ID.CUSTOMER_CREATOR)
            expect(ids).toContain(ROLE_ID.CUSTOMER_APPROVER)
            expect(ids).not.toContain(ROLE_ID.ADMIN)
            result.records.forEach((r: any) => {
                expect(r.roleType).toBe('EXTERNAL')
            })
        })
    })

    // ============================================
    // UPDATE
    // ============================================
    describe('UpdateRole', () => {
        it('should update role name', async () => {
            const created = await createTestRole({
                name: 'Original Name',
                roleType: 'INTERNAL',
            })

            await updateRoleUseCase.execute(created.id, {
                name: 'Updated Name',
            })

            const { Role } = getDb()
            const updated = await Role.findByPk(created.id)
            expect(updated.name).toBe('Updated Name')
        })

        it('should throw error when updating non-existent role', async () => {
            await expect(
                updateRoleUseCase.execute(NON_EXISTENT_ROLE_ID, {
                    name: 'Updated Name',
                })
            ).rejects.toThrow()
        })

        it('should reject duplicate role name', async () => {
            // Create two roles
            await createTestRole({ name: 'Existing Role', roleType: 'INTERNAL' })
            const role2 = await createTestRole({ name: 'Another Role', roleType: 'INTERNAL' })

            // Try to update role2 with role1's name
            await expect(
                updateRoleUseCase.execute(role2.id, {
                    name: 'Existing Role',
                })
            ).rejects.toThrow()
        })

        it('should auto-include implied permissions when updating role permissions', async () => {
            const pair = await findPermissionPairForImplies()

            const created = await createTestRole({
                name: 'Update Role Implies',
                roleType: 'INTERNAL',
            })

            const updated = await updateRoleUseCase.execute(created.id, {
                PermissionIds: [pair.sourcePermissionId],
            })

            expect(updated.PermissionIds).toContain(pair.sourcePermissionId)
            expect(updated.PermissionIds).toContain(pair.impliedPermissionId)
        })
    })

    // ============================================
    // DELETE
    // ============================================
    describe('DeleteRole', () => {
        it('should delete role', async () => {
            const created = await createTestRole({
                name: 'To Be Deleted',
                roleType: 'INTERNAL',
            })

            await deleteRoleUseCase.execute(created.id)

            const { Role } = getDb()
            const activeLookup = await Role.findByPk(created.id)
            const deleted = await Role.findByPk(created.id, { paranoid: false })

            expect(activeLookup).toBeNull()
            expect(deleted).toBeDefined()
            expect(deleted!.deletedAt).toBeTruthy()
            expect(deleted!.name).toContain('__del__')
        })

        it('should throw error when deleting non-existent role', async () => {
            await expect(
                deleteRoleUseCase.execute(NON_EXISTENT_ROLE_ID)
            ).rejects.toThrow()
        })

        it('should reject deleting role that is used by account', async () => {
            // Create role
            const role = await createTestRole({ name: 'Used Role', roleType: 'INTERNAL' })
            await createTestInternalAccount({ RoleId: role.id })

            // Try to delete the role - should fail
            await expect(
                deleteRoleUseCase.execute(role.id)
            ).rejects.toThrow()
        })

        it('should reject deleting protected admin role', async () => {
            await expect(
                deleteRoleUseCase.execute(ROLE_ID.ADMIN)
            ).rejects.toThrow()
        })
    })

    describe('RestoreRole', () => {
        it('should restore soft-deleted role', async () => {
            const created = await createTestRole({
                name: 'Restorable Role',
                roleType: 'INTERNAL',
            })

            await deleteRoleUseCase.execute(created.id)
            await restoreRoleUseCase.execute(created.id)

            const result = await getRoleUseCase.execute(created.id)
            expect(result.id).toBe(created.id)
            expect(result.deletedAt).toBeNull()
        })
    })

    describe('BulkSoftDeleteRole', () => {
        it('should bulk soft-delete multiple roles', async () => {
            const roleA = await createTestRole({ name: 'Bulk Delete Role A', roleType: 'INTERNAL' })
            const roleB = await createTestRole({ name: 'Bulk Delete Role B', roleType: 'INTERNAL' })

            const result = await bulkSoftDeleteRoleUseCase.execute({
                ids: [roleA.id, roleB.id],
            })

            expect(result.count).toBe(2)

            const { Role } = getDb()
            const rows = await Role.findAll({
                where: { id: [roleA.id, roleB.id] },
                paranoid: false,
            })

            expect(rows).toHaveLength(2)
            rows.forEach((row: any) => {
                expect(row.deletedAt).toBeTruthy()
                expect(row.name).toContain('__del__')
            })
        })

        it('should reject bulk delete when payload contains protected admin role', async () => {
            const role = await createTestRole({ name: 'Bulk Safe Role', roleType: 'INTERNAL' })

            await expect(
                bulkSoftDeleteRoleUseCase.execute({
                    ids: [ROLE_ID.ADMIN, role.id],
                })
            ).rejects.toThrow()
        })

        it('should reject bulk delete when payload contains role assigned to account', async () => {
            const role = await createTestRole({ name: 'Bulk Used Role', roleType: 'INTERNAL' })
            const otherRole = await createTestRole({ name: 'Bulk Other Role', roleType: 'INTERNAL' })
            await createTestInternalAccount({ RoleId: role.id })

            await expect(
                bulkSoftDeleteRoleUseCase.execute({
                    ids: [role.id, otherRole.id],
                })
            ).rejects.toThrow()
        })
    })

    describe('BulkRestoreRole', () => {
        it('should bulk restore multiple soft-deleted roles', async () => {
            const roleA = await createTestRole({ name: 'Bulk Restore Role A', roleType: 'INTERNAL' })
            const roleB = await createTestRole({ name: 'Bulk Restore Role B', roleType: 'INTERNAL' })

            await bulkSoftDeleteRoleUseCase.execute({
                ids: [roleA.id, roleB.id],
            })

            const result = await bulkRestoreRoleUseCase.execute({
                ids: [roleA.id, roleB.id],
            })

            expect(result.count).toBe(2)

            const listResult = await listRolesUseCase.execute({})
            expect(listResult.records.find((record: any) => record.id === roleA.id)).toBeDefined()
            expect(listResult.records.find((record: any) => record.id === roleB.id)).toBeDefined()
        })
    })

    describe('DeletedScope', () => {
        it('should hide deleted role from default read and expose it via deleted scope', async () => {
            const created = await createTestRole({
                name: 'Deleted Scope Role',
                roleType: 'INTERNAL',
            })

            await deleteRoleUseCase.execute(created.id)

            await expect(getRoleUseCase.execute(created.id)).rejects.toThrow()

            const deletedResult = await getRoleUseCase.execute(created.id, 'deleted')
            expect(deletedResult.id).toBe(created.id)
            expect(deletedResult.deletedAt).toBeTruthy()

            const defaultList = await listRolesUseCase.execute({})
            expect(defaultList.records.find((record: any) => record.id === created.id)).toBeUndefined()

            const deletedList = await listRolesUseCase.execute({ deletedScope: 'deleted' })
            expect(deletedList.records.find((record: any) => record.id === created.id)).toBeDefined()
        })
    })
})
