import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockRedisClient, mockRedisManagerFactory } from '../../../mocks/MockRedisCache'

// Mock RedisManager so cacheFn uses in-memory store
vi.mock('../../../../src/helpers/redis/RedisManager', () => mockRedisManagerFactory)

import { permissionCheckHelper } from '../../../../src/helpers/PermissionCheckHelper'

describe('PermissionCheckHelper', () => {
    const originalDbPrimary = (global as any).DB_PRIMARY

    beforeEach(() => {
        mockRedisClient._reset()
            ; (global as any).DB_PRIMARY = {
                sequelize: {
                    query: vi.fn(),
                },
            }
    })

    afterEach(() => {
        ; (global as any).DB_PRIMARY = originalDbPrimary
        vi.restoreAllMocks()
    })

    it('should return permission codes by role id from query rows', async () => {
        ; (global as any).DB_PRIMARY.sequelize.query.mockResolvedValue([
            { code: 'master_data.truck.update' },
            { code: 'master_data.truck.read' },
            { code: '' },
            { code: null },
            { code: undefined },
        ])

        const result = await permissionCheckHelper.getRolePermissionCodes('role-1')

        expect((global as any).DB_PRIMARY.sequelize.query).toHaveBeenCalledTimes(1)
        expect(result).toEqual([
            'master_data.truck.update',
            'master_data.truck.read',
        ])
    })

    it('should return cached result on second call (cache HIT)', async () => {
        ; (global as any).DB_PRIMARY.sequelize.query.mockResolvedValue([
            { code: 'a.read' },
        ])

        // First call — cache MISS, hits DB
        await permissionCheckHelper.getRolePermissionCodes('role-2')
        // Wait for async cache set
        await new Promise((r) => setTimeout(r, 10))

        // Second call — cache HIT, should NOT hit DB again
        const result = await permissionCheckHelper.getRolePermissionCodes('role-2')

        expect((global as any).DB_PRIMARY.sequelize.query).toHaveBeenCalledTimes(1)
        expect(result).toEqual(['a.read'])
    })

    it('should return empty array when query returns no rows', async () => {
        ; (global as any).DB_PRIMARY.sequelize.query.mockResolvedValue([])

        const result = await permissionCheckHelper.getRolePermissionCodes('missing-role')

        expect((global as any).DB_PRIMARY.sequelize.query).toHaveBeenCalledTimes(1)
        expect(result).toEqual([])
    })

    it('should validate hasAll correctly', async () => {
        const spy = vi
            .spyOn(permissionCheckHelper, 'getRolePermissionCodes')
            .mockResolvedValue(['a.read', 'a.update'])

        await expect(permissionCheckHelper.hasAll('role-1', ['a.read'])).resolves.toBe(true)
        await expect(permissionCheckHelper.hasAll('role-1', ['a.read', 'a.update'])).resolves.toBe(true)
        await expect(permissionCheckHelper.hasAll('role-1', ['a.read', 'a.delete'])).resolves.toBe(false)
        expect(spy).toHaveBeenCalledTimes(3)
    })

    it('should validate hasAny correctly', async () => {
        const spy = vi
            .spyOn(permissionCheckHelper, 'getRolePermissionCodes')
            .mockResolvedValue(['a.read', 'a.update'])

        await expect(permissionCheckHelper.hasAny('role-1', ['a.delete', 'a.read'])).resolves.toBe(true)
        await expect(permissionCheckHelper.hasAny('role-1', ['a.delete', 'a.archive'])).resolves.toBe(false)
        expect(spy).toHaveBeenCalledTimes(2)
    })
})
