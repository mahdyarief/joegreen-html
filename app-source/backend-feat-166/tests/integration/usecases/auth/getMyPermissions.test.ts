/**
 * GetMyPermissionsUseCase Integration Tests
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { cleanTables } from '../../../setup'
import { createTestInternalAccount } from '../../../fixtures'
import { ROLE_ID } from '../../../../src/constants/AppConstants'
import { getMyPermissionsUseCase } from '../../../../src/usecases/auth'
import { cacheHelper } from '../../../../src/helpers/CacheHelper'

const findFirstPermissionLeaf = (nodes: any[]): any | null => {
    for (const node of nodes || []) {
        if (Array.isArray(node.permissions) && node.permissions.length > 0) {
            return node.permissions[0]
        }
        if (Array.isArray(node.children) && node.children.length > 0) {
            const childLeaf = findFirstPermissionLeaf(node.children)
            if (childLeaf) return childLeaf
        }
    }
    return null
}

describe('Auth - GetMyPermissions', () => {
    let sharedAccountId = ''

    beforeAll(async () => {
        await cleanTables('tb_project_account', 'tb_account')

        const account = await createTestInternalAccount({
            RoleId: ROLE_ID.ADMIN,
        })
        sharedAccountId = account.id
    })

    beforeEach(async () => {
        await cacheHelper.clear()
    })

    it('should return flat view as permission code array', async () => {
        const result = await getMyPermissionsUseCase.execute(sharedAccountId, {
            view: 'flat',
        }) as any

        expect(result.permissionsFlat).toBeDefined()
        expect(Array.isArray(result.permissionsFlat)).toBe(true)
        expect(result.permissionsFlat.length).toBeGreaterThan(0)
        expect(typeof result.permissionsFlat[0]).toBe('string')
        expect(result.permissionsTree).toBeUndefined()
    })

    it('should return tree view without description and implies fields', async () => {
        const result = await getMyPermissionsUseCase.execute(sharedAccountId, {
            view: 'tree',
        }) as any

        expect(result.permissionsFlat).toBeUndefined()
        expect(Array.isArray(result.permissionsTree)).toBe(true)
        expect(result.permissionsTree.length).toBeGreaterThan(0)

        const leaf = findFirstPermissionLeaf(result.permissionsTree)
        expect(leaf).toBeTruthy()
        expect(leaf.id).toBeTruthy()
        expect(typeof leaf.code).toBe('string')
        expect(typeof leaf.label).toBe('string')
        expect(leaf.description).toBeUndefined()
        expect(leaf.implies).toBeUndefined()
    })

    it('should return both view with flat and tree payloads', async () => {
        const result = await getMyPermissionsUseCase.execute(sharedAccountId, {
            view: 'both',
        }) as any

        expect(Array.isArray(result.permissionsFlat)).toBe(true)
        expect(result.permissionsFlat.length).toBeGreaterThan(0)
        expect(Array.isArray(result.permissionsTree)).toBe(true)
        expect(result.permissionsTree.length).toBeGreaterThan(0)
    })
})
