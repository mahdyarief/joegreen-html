import { describe, expect, it } from 'vitest'
import {
    hasActiveProjectContext,
    isActiveProjectAssigned,
    isExternalAccount,
    isInternalAccount,
    resolveAccountType,
} from '../../../../src/helpers/AuthContextHelper'
import { ACCOUNT } from '../../../../src/constants/AppConstants'

describe('AuthContextHelper', () => {
    it('should classify external account from CustomerId presence', () => {
        expect(isExternalAccount({ CustomerId: 'customer-1' })).toBe(true)
        expect(isExternalAccount({ CustomerId: null })).toBe(false)
        expect(isExternalAccount({})).toBe(false)
    })

    it('should classify internal account as inverse of external', () => {
        expect(isInternalAccount({ CustomerId: 'customer-1' })).toBe(false)
        expect(isInternalAccount({ CustomerId: null })).toBe(true)
    })

    it('should resolve account type from context', () => {
        expect(resolveAccountType({ CustomerId: 'customer-1' })).toBe(ACCOUNT.TYPE.EXTERNAL)
        expect(resolveAccountType({ CustomerId: null })).toBe(ACCOUNT.TYPE.INTERNAL)
    })

    it('should validate active project context presence', () => {
        expect(hasActiveProjectContext({ activeProjectId: 'project-1' })).toBe(true)
        expect(hasActiveProjectContext({ activeProjectId: '' })).toBe(false)
        expect(hasActiveProjectContext({})).toBe(false)
    })

    it('should validate active project assignment against project list', () => {
        expect(
            isActiveProjectAssigned({
                activeProjectId: 'project-1',
                projects: [{ id: 'project-1' }, { id: 'project-2' }],
            })
        ).toBe(true)

        expect(
            isActiveProjectAssigned({
                activeProjectId: 'project-3',
                projects: [{ id: 'project-1' }],
            })
        ).toBe(false)
    })
})

