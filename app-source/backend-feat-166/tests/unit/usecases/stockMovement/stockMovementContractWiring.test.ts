import { describe, expect, it } from 'vitest'
import { ROLE_ID } from '../../../../src/constants/AppConstants'
import { BackfillStockMovementCodesUseCase } from '../../../../src/usecases/stockMovement/BackfillStockMovementCodesUseCase'

const actor = { id: 'authenticated-account-id', RoleId: ROLE_ID.ADMIN }

describe('Stock movement request guard regressions', () => {
    it('enforces Admin independently of permission/RBAC bypass or caller body claims', async () => {
        const useCase = new BackfillStockMovementCodesUseCase()
        await expect(useCase.execute({ data: { RoleId: ROLE_ID.ADMIN }, actor: { ...actor, RoleId: ROLE_ID.WAREHOUSE } })).rejects.toMatchObject({ num: 403 })
        await expect(useCase.execute({ data: null, actor })).rejects.toMatchObject({ num: 422 })
        await expect(useCase.execute({ data: { limit: 501 }, actor })).rejects.toMatchObject({ num: 422 })
    })
})
