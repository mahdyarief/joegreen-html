import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ROLE_ID } from '../../../../src/constants/AppConstants'
import { roleDeleteGuardHelper } from '../../../../src/usecases/role/helpers/RoleDeleteGuardHelper'

describe('RoleDeleteGuardHelper', () => {
    beforeEach(() => {
        ;(global as any).DB_PRIMARY = {
            Account: {
                findOne: vi.fn(),
            },
        }
    })

    describe('protected role checks', () => {
        it('should detect admin as protected role', () => {
            expect(roleDeleteGuardHelper.isProtectedRole({ id: ROLE_ID.ADMIN } as any)).toBe(true)
        })

        it('should detect non-admin role as not protected', () => {
            expect(roleDeleteGuardHelper.isProtectedRole({ id: 'role-1' } as any)).toBe(false)
        })

        it('should throw when single role is protected', () => {
            expect(() =>
                roleDeleteGuardHelper.ensureRoleIsNotProtected({ id: ROLE_ID.ADMIN } as any)
            ).toThrow('This role is protected and cannot be deleted.')
        })

        it('should not throw when single role is not protected', () => {
            expect(() =>
                roleDeleteGuardHelper.ensureRoleIsNotProtected({ id: 'role-1' } as any)
            ).not.toThrow()
        })

        it('should throw when bulk payload contains protected role', () => {
            expect(() =>
                roleDeleteGuardHelper.ensureRolesAreNotProtected([
                    { id: 'role-1' } as any,
                    { id: ROLE_ID.ADMIN } as any,
                ])
            ).toThrow('This role is protected and cannot be deleted.')
        })
    })

    describe('assignment checks', () => {
        it('should not throw when single role is not assigned', async () => {
            ;(global as any).DB_PRIMARY.Account.findOne.mockResolvedValue(null)

            await expect(
                roleDeleteGuardHelper.ensureRoleIsNotAssigned('role-1')
            ).resolves.toBeUndefined()
        })

        it('should throw when single role is assigned', async () => {
            ;(global as any).DB_PRIMARY.Account.findOne.mockResolvedValue({ id: 'account-1' })

            await expect(
                roleDeleteGuardHelper.ensureRoleIsNotAssigned('role-1')
            ).rejects.toThrow('This role is still assigned to account(s) and cannot be deleted.')
        })

        it('should not throw when bulk roles are not assigned', async () => {
            ;(global as any).DB_PRIMARY.Account.findOne.mockResolvedValue(null)

            await expect(
                roleDeleteGuardHelper.ensureRolesAreNotAssigned(['role-1', 'role-2'])
            ).resolves.toBeUndefined()
        })

        it('should throw when any bulk role is assigned', async () => {
            ;(global as any).DB_PRIMARY.Account.findOne.mockResolvedValue({ id: 'account-1' })

            await expect(
                roleDeleteGuardHelper.ensureRolesAreNotAssigned(['role-1', 'role-2'])
            ).rejects.toThrow('This role is still assigned to account(s) and cannot be deleted.')
        })
    })
})
