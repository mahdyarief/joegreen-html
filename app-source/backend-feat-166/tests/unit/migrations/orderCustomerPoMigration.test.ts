import { createRequire } from 'node:module'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryTypes } from 'sequelize'

const migration = createRequire(import.meta.url)('../../../migrations/20261008000001-add-customer-po-base-and-suffix-to-tb_order.js')
const uniqueMigration = createRequire(import.meta.url)('../../../migrations/20261008000002-add-unique-customer-po-suffix-to-tb_order.js')
const query = vi.fn()
const describeTable = vi.fn()
const queryInterface = { sequelize: { query }, describeTable }

beforeEach(() => {
    query.mockReset().mockResolvedValue([])
    describeTable.mockReset().mockResolvedValue({ customerPoNumber: {} })
})

describe('Customer PO suffix unique migration', () => {
    const indexName = 'idx_order_customer_po_suffix_unique'
    const uniqueInterface = {
        sequelize: { query }, describeTable, showIndex: vi.fn(), addIndex: vi.fn(), removeIndex: vi.fn(),
    }
    beforeEach(() => {
        describeTable.mockResolvedValue({ customerPoSuffix: {} })
        uniqueInterface.showIndex.mockReset().mockResolvedValue([])
        uniqueInterface.addIndex.mockReset().mockResolvedValue(undefined)
        uniqueInterface.removeIndex.mockReset().mockResolvedValue(undefined)
    })

    it('requires the column migration first', async () => {
        describeTable.mockResolvedValue({})
        await expect(uniqueMigration.up(uniqueInterface, { QueryTypes })).rejects.toThrow('column migration first')
        expect(uniqueInterface.addIndex).not.toHaveBeenCalled()
    })

    it('aborts on duplicate non-null suffixes without any data mutation', async () => {
        query.mockResolvedValue([{ customerPoSuffix: 'DID00003F', orderCount: 2 }])
        await expect(uniqueMigration.up(uniqueInterface, { QueryTypes })).rejects.toThrow('Duplicate non-null')
        expect(query.mock.calls[0][0]).toContain('WHERE customerPoSuffix IS NOT NULL')
        expect(uniqueInterface.addIndex).not.toHaveBeenCalled()
    })

    it('creates a unique suffix index, not a base/final PO index', async () => {
        await uniqueMigration.up(uniqueInterface, { QueryTypes })
        expect(uniqueInterface.addIndex).toHaveBeenCalledWith('tb_order', ['customerPoSuffix'], { name: indexName, unique: true })
    })

    it('allows retry when the expected unique index already exists', async () => {
        uniqueInterface.showIndex.mockResolvedValue([{ name: indexName, unique: true, fields: [{ attribute: 'customerPoSuffix' }] }])
        await uniqueMigration.up(uniqueInterface, { QueryTypes })
        expect(uniqueInterface.addIndex).not.toHaveBeenCalled()
    })

    it('refuses an index with the same name but a different definition', async () => {
        uniqueInterface.showIndex.mockResolvedValue([{ name: indexName, unique: false, fields: [{ attribute: 'customerPoSuffix' }] }])
        await expect(uniqueMigration.up(uniqueInterface, { QueryTypes })).rejects.toThrow('unexpected definition')
    })

    it('drops only the named index on rollback, retaining the columns', async () => {
        uniqueInterface.showIndex.mockResolvedValue([{ name: indexName }])
        await uniqueMigration.down(uniqueInterface)
        expect(uniqueInterface.removeIndex).toHaveBeenCalledWith('tb_order', indexName)
    })
})

describe('Customer PO migration safety', () => {
    it('aborts on overlength data before any schema mutation', async () => {
        query.mockResolvedValueOnce([{ id: 123 }])
        await expect(migration.up(queryInterface, { QueryTypes })).rejects.toThrow('order 123 exceeds the limit')
        expect(query).toHaveBeenCalledTimes(1)
        expect(query.mock.calls[0][0]).toContain('CHAR_LENGTH(`customerPoNumber`) > 35')
        expect(describeTable).not.toHaveBeenCalled()
    })

    it('narrows the final column and adds nullable columns in one ALTER without rewriting data', async () => {
        await migration.up(queryInterface, { QueryTypes })
        expect(query).toHaveBeenCalledTimes(2)
        const ddl = query.mock.calls[1][0]
        expect(ddl).toContain('VARCHAR(35) NULL')
        expect(ddl).toContain('ADD COLUMN `customerPoBase` VARCHAR(25) NULL')
        expect(ddl).toContain('ADD COLUMN `customerPoSuffix` CHAR(9) NULL')
        expect(ddl).not.toContain('UPDATE')
    })

    it('does not add existing columns again on retry', async () => {
        describeTable.mockResolvedValue({ customerPoNumber: {}, customerPoBase: {}, customerPoSuffix: {} })
        await migration.up(queryInterface, { QueryTypes })
        expect(query.mock.calls[1][0]).not.toContain('ADD COLUMN')
    })

    it('widens final PO on rollback without changing stored references', async () => {
        describeTable.mockResolvedValue({ customerPoNumber: {}, customerPoBase: {}, customerPoSuffix: {} })
        await migration.down(queryInterface)
        expect(query).toHaveBeenCalledTimes(1)
        expect(query.mock.calls[0][0]).toContain('VARCHAR(50) NULL')
        expect(query.mock.calls[0][0]).toContain('DROP COLUMN `customerPoSuffix`')
        expect(query.mock.calls[0][0]).not.toContain('UPDATE')
    })
})
