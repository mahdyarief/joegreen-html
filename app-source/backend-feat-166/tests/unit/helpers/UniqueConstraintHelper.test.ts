import { describe, it, expect, vi } from 'vitest'

vi.mock('../../../src/helpers/LangHelper', () => ({
    langHelper: {
        t: (key: string) => `t:${key}`,
    },
}))

import { getUniqueConstraintMessage } from '../../../src/helpers/UniqueConstraintHelper'

describe('UniqueConstraintHelper', () => {
    it('should return translated message for known index', () => {
        const msg = getUniqueConstraintMessage('idx_truck_size_maxload_unique')
        expect(msg).toBe('t:TruckConfigAlreadyExists')
    })

    it('should return null for unknown index', () => {
        const msg = getUniqueConstraintMessage('idx_unknown')
        expect(msg).toBeNull()
    })

    it('should return null for empty input', () => {
        expect(getUniqueConstraintMessage('')).toBeNull()
        expect(getUniqueConstraintMessage(null)).toBeNull()
        expect(getUniqueConstraintMessage(undefined)).toBeNull()
    })
})
