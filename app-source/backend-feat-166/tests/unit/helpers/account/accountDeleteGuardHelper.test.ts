import { describe, expect, it } from 'vitest'

import { accountDeleteGuardHelper } from '../../../../src/usecases/account/helpers/AccountDeleteGuardHelper'
import { ACCOUNT } from '../../../../src/constants/AppConstants'

describe('AccountDeleteGuardHelper', () => {
    describe('ensureNotSelfDelete', () => {
        it('should not throw when actor deletes another account', () => {
            expect(() =>
                accountDeleteGuardHelper.ensureNotSelfDelete('target-account', 'actor-account')
            ).not.toThrow()
        })

        it('should throw when actor deletes own account', () => {
            expect(() =>
                accountDeleteGuardHelper.ensureNotSelfDelete('same-account', 'same-account')
            ).toThrow('You cannot delete your own account.')
        })
    })

    describe('ensureAccountIsNotProtected', () => {
        it('should not throw for non-protected account email', () => {
            expect(() =>
                accountDeleteGuardHelper.ensureAccountIsNotProtected({
                    email: 'user@example.com',
                })
            ).not.toThrow()
        })

        it('should throw for protected admin email', () => {
            expect(() =>
                accountDeleteGuardHelper.ensureAccountIsNotProtected({
                    email: ACCOUNT.PROTECTED_EMAIL.ADMIN,
                })
            ).toThrow('This account is protected and cannot be deleted.')
        })

        it('should compare protected email case-insensitively', () => {
            expect(() =>
                accountDeleteGuardHelper.ensureAccountIsNotProtected({
                    email: ACCOUNT.PROTECTED_EMAIL.ADMIN.toUpperCase(),
                })
            ).toThrow('This account is protected and cannot be deleted.')
        })
    })

    describe('ensureAccountsDoNotIncludeSelf', () => {
        it('should not throw when payload does not include actor account', () => {
            expect(() =>
                accountDeleteGuardHelper.ensureAccountsDoNotIncludeSelf([
                    { id: 'account-1' } as any,
                    { id: 'account-2' } as any,
                ], 'actor-account')
            ).not.toThrow()
        })

        it('should throw when payload includes actor account', () => {
            expect(() =>
                accountDeleteGuardHelper.ensureAccountsDoNotIncludeSelf([
                    { id: 'account-1' } as any,
                    { id: 'actor-account' } as any,
                ], 'actor-account')
            ).toThrow('You cannot delete your own account.')
        })
    })

    describe('ensureAccountsAreNotProtected', () => {
        it('should not throw when payload has no protected account', () => {
            expect(() =>
                accountDeleteGuardHelper.ensureAccountsAreNotProtected([
                    { email: 'user1@example.com' } as any,
                    { email: 'user2@example.com' } as any,
                ])
            ).not.toThrow()
        })

        it('should throw when payload includes protected admin account', () => {
            expect(() =>
                accountDeleteGuardHelper.ensureAccountsAreNotProtected([
                    { email: 'user1@example.com' } as any,
                    { email: ACCOUNT.PROTECTED_EMAIL.ADMIN } as any,
                ])
            ).toThrow('This account is protected and cannot be deleted.')
        })

        it('should compare protected email case-insensitively in bulk payload', () => {
            expect(() =>
                accountDeleteGuardHelper.ensureAccountsAreNotProtected([
                    { email: ACCOUNT.PROTECTED_EMAIL.ADMIN.toUpperCase() } as any,
                ])
            ).toThrow('This account is protected and cannot be deleted.')
        })
    })
})
