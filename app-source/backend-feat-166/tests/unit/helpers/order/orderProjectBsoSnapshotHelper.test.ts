import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveOrderProjectBsoHeader } from '../../../../src/usecases/order/helpers/OrderProjectBsoSnapshotHelper'

const project = { id: 'project', BcBlanketSalesOrderId: 'bso', bcBlanketOrderNo: 'BSO' }

afterEach(() => vi.unstubAllGlobals())

describe('Project BSO header reuse', () => {
    it('reuses the loaded header without querying Project or BSO lines', () => {
        const findByPk = vi.fn()
        const query = vi.fn()
        vi.stubGlobal('DB_PRIMARY', { Project: { findByPk }, sequelize: { query } })

        expect(resolveOrderProjectBsoHeader('project', project)).toEqual({
            BcBlanketSalesOrderId: 'bso', bcBlanketOrderNo: 'BSO',
        })
        expect(findByPk).not.toHaveBeenCalled()
        expect(query).not.toHaveBeenCalled()
    })

    it('accepts equivalent UUID casing', () => {
        const id = '00000000-0000-4000-8000-00000000000a'
        expect(resolveOrderProjectBsoHeader(id.toUpperCase(), { ...project, id })).toEqual({
            BcBlanketSalesOrderId: 'bso', bcBlanketOrderNo: 'BSO',
        })
    })

    it.each([
        { ...project, BcBlanketSalesOrderId: null },
        { ...project, bcBlanketOrderNo: null },
        { ...project, id: 'different-project' },
    ])('rejects an incomplete or wrong-project header', (snapshot) => {
        expect(() => resolveOrderProjectBsoHeader('project', snapshot)).toThrow()
    })
})
