import { describe, expect, it } from 'vitest'
import { ACCOUNT, PERMISSION } from '../../../../src/constants/AppConstants'
import { permissionPolicyHelper } from '../../../../src/helpers/PermissionPolicyHelper'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'

describe('PermissionPolicyHelper', () => {
    describe('validateAudience', () => {
        it('should allow INTERNAL role with INTERNAL and BOTH permissions', () => {
            expect(() =>
                permissionPolicyHelper.validateAudience(ACCOUNT.TYPE.INTERNAL, [
                    { id: 'p1', code: 'master.truck.read', audience: PERMISSION.AUDIENCE.INTERNAL },
                    { id: 'p2', code: 'master.truck.update', audience: PERMISSION.AUDIENCE.BOTH },
                ])
            ).not.toThrow()
        })

        it('should allow EXTERNAL role with EXTERNAL and BOTH permissions', () => {
            expect(() =>
                permissionPolicyHelper.validateAudience(ACCOUNT.TYPE.EXTERNAL, [
                    { id: 'p1', code: 'order.order.read', audience: PERMISSION.AUDIENCE.EXTERNAL },
                    { id: 'p2', code: 'order.order.create', audience: PERMISSION.AUDIENCE.BOTH },
                ])
            ).not.toThrow()
        })

        it('should throw when permission audience is incompatible with roleType', () => {
            expect.assertions(2)
            try {
                permissionPolicyHelper.validateAudience(ACCOUNT.TYPE.EXTERNAL, [
                    { id: 'p1', code: 'master.truck.read', audience: PERMISSION.AUDIENCE.INTERNAL },
                ])
            } catch (err: unknown) {
                const apiError = err as { num?: number; message?: string }
                expect(apiError?.num).toBe(400)
                expect(Boolean(apiError?.message)).toBe(true)
            }
        })
    })

    describe('collectImpliedPermissionCodes', () => {
        it.each([
            PERMISSION_CODE.ORDER.ORDER.CREATE_ANY,
            PERMISSION_CODE.ORDER.ORDER.UPDATE_ANY,
        ])('should imply order and project read for %s', (code) => {
            const result = permissionPolicyHelper.collectImpliedPermissionCodes([code])

            expect(result).toEqual(expect.arrayContaining([
                PERMISSION_CODE.ORDER.ORDER.READ_ANY,
                PERMISSION_CODE.MASTER_DATA.PROJECT.READ,
            ]))
            expect(new Set(result).size).toBe(result.length)
        })

        it('should not grant global project read to customer order permissions', () => {
            const result = permissionPolicyHelper.collectImpliedPermissionCodes([
                PERMISSION_CODE.ORDER.ORDER.CREATE,
                PERMISSION_CODE.ORDER.ORDER.UPDATE_OWN,
                PERMISSION_CODE.ORDER.ORDER.UPDATE_PROJECT,
            ])

            expect(result).not.toContain(PERMISSION_CODE.MASTER_DATA.PROJECT.READ)
        })

        it('should collect unique implied permission codes from registry config', () => {
            const result = permissionPolicyHelper.collectImpliedPermissionCodes([
                'master_data.truck.update',
                'master_data.truck.read',
                'invalid.code',
            ])

            expect(result).toContain('master_data.truck.read')
        })
    })
})
