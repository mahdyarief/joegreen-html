import { createRequire } from 'node:module'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryTypes } from 'sequelize'

const require = createRequire(import.meta.url)
const schemaMigration = require('../../../migrations/20261010000001-add-stock-movement-code-and-undo.js')
const indexMigration = require('../../../migrations/20261010000002-update-stock-movement-query-indexes.js')
const table = 'tb_stock_movement'
const fkName = 'fk_stock_movement_undo_of'
const codeIndex = 'idx_stock_movement_code_unique'
const undoIndex = 'idx_stock_movement_undo_of_unique'

type Index = { name: string; unique: boolean; fields: Array<{ attribute: string; length?: number }> }
const makeIndex = (name: string, fields: string[], unique = false): Index => ({
    name, unique, fields: fields.map((attribute) => ({ attribute })),
})
const qi = {
    sequelize: { query: vi.fn() },
    describeTable: vi.fn(),
    showIndex: vi.fn(),
    addIndex: vi.fn(),
    removeIndex: vi.fn(),
    getForeignKeyReferencesForTable: vi.fn(),
    addConstraint: vi.fn(),
    removeConstraint: vi.fn(),
}
const completeColumns = {
    qty: { type: 'INT UNSIGNED', allowNull: false },
    movementCode: { type: 'VARCHAR(30)', allowNull: true },
    UndoOfStockMovementId: { type: 'BIGINT UNSIGNED', allowNull: true },
    undoReasonCode: { type: 'VARCHAR(32)', allowNull: true },
    undoNote: { type: 'VARCHAR(255)', allowNull: true },
}
const undoReference = {
    constraintName: fkName, columnName: 'UndoOfStockMovementId',
    referencedTableName: table, referencedColumnName: 'id',
}

beforeEach(() => {
    vi.resetAllMocks()
    qi.sequelize.query.mockResolvedValue([])
    qi.describeTable.mockResolvedValue({ qty: { type: 'SMALLINT UNSIGNED', allowNull: false } })
    qi.showIndex.mockResolvedValue([])
    qi.getForeignKeyReferencesForTable.mockResolvedValue([])
})

describe('Stock movement code/undo schema migration', () => {
    it('adds nullable metadata and widens qty without backfilling business data', async () => {
        await schemaMigration.up(qi)
        const sql = qi.sequelize.query.mock.calls[0][0]
        expect(sql).toContain('MODIFY COLUMN `qty` INT UNSIGNED NOT NULL')
        expect(sql).toContain('ADD COLUMN `movementCode` VARCHAR(30) NULL')
        expect(sql).toContain('ADD COLUMN `UndoOfStockMovementId` BIGINT UNSIGNED NULL')
        expect(sql).toContain('ADD COLUMN `undoReasonCode` VARCHAR(32) NULL')
        expect(sql).toContain('ADD COLUMN `undoNote` VARCHAR(255) NULL')
        expect(sql).not.toMatch(/\b(?:UPDATE|DELETE|INSERT)\b/)
        expect(qi.addIndex).toHaveBeenCalledWith(table, ['movementCode'], { name: codeIndex, unique: true })
        expect(qi.addIndex).toHaveBeenCalledWith(table, ['UndoOfStockMovementId'], { name: undoIndex, unique: true })
        expect(qi.addConstraint).toHaveBeenCalledWith(table, {
            fields: ['UndoOfStockMovementId'], type: 'foreign key', name: fkName,
            references: { table, field: 'id' }, onDelete: 'RESTRICT', onUpdate: 'RESTRICT',
        })
        expect(qi.addIndex.mock.invocationCallOrder[1]).toBeLessThan(qi.addConstraint.mock.invocationCallOrder[0])
    })

    it('can resume after completed DDL without adding duplicate columns/indexes/FK', async () => {
        qi.describeTable.mockResolvedValue(completeColumns)
        qi.showIndex.mockResolvedValue([makeIndex(codeIndex, ['movementCode'], true), makeIndex(undoIndex, ['UndoOfStockMovementId'], true)])
        qi.getForeignKeyReferencesForTable.mockResolvedValue([undoReference])
        await schemaMigration.up(qi)
        expect(qi.sequelize.query).not.toHaveBeenCalled()
        expect(qi.addIndex).not.toHaveBeenCalled()
        expect(qi.addConstraint).not.toHaveBeenCalled()
    })

    it('rejects incompatible existing columns before DDL', async () => {
        qi.describeTable.mockResolvedValue({ ...completeColumns, movementCode: { type: 'VARCHAR(10)', allowNull: true } })
        await expect(schemaMigration.up(qi)).rejects.toThrow('unexpected definition')
        expect(qi.sequelize.query).not.toHaveBeenCalled()
    })

    it('rejects a non-unique or prefix-only index under the expected name', async () => {
        qi.describeTable.mockResolvedValue(completeColumns)
        qi.showIndex.mockResolvedValue([makeIndex(codeIndex, ['movementCode'])])
        await expect(schemaMigration.up(qi)).rejects.toThrow('unexpected definition')
        qi.showIndex.mockResolvedValue([{ ...makeIndex(codeIndex, ['movementCode'], true), fields: [{ attribute: 'movementCode', length: 10 }] }])
        await expect(schemaMigration.up(qi)).rejects.toThrow('unexpected definition')
    })

    it('rejects an undo FK pointing to another table', async () => {
        qi.describeTable.mockResolvedValue(completeColumns)
        qi.getForeignKeyReferencesForTable.mockResolvedValue([{ ...undoReference, referencedTableName: 'tb_item' }])
        await expect(schemaMigration.up(qi)).rejects.toThrow('unexpected definition')
        expect(qi.addConstraint).not.toHaveBeenCalled()
    })

    it('refuses rollback before any DDL if metadata or oversized qty is present', async () => {
        qi.describeTable.mockResolvedValue(completeColumns)
        qi.sequelize.query.mockResolvedValue([{ id: 123 }])
        await expect(schemaMigration.down(qi, { QueryTypes })).rejects.toThrow('Preserve audit data')
        const sql = qi.sequelize.query.mock.calls[0][0]
        expect(sql).toContain('`qty` > 65535')
        for (const field of ['movementCode', 'UndoOfStockMovementId', 'undoReasonCode', 'undoNote']) {
            expect(sql).toContain(`\`${field}\` IS NOT NULL`)
        }
        expect(qi.sequelize.query).toHaveBeenCalledTimes(1)
        expect(qi.removeConstraint).not.toHaveBeenCalled()
        expect(qi.removeIndex).not.toHaveBeenCalled()
    })

    it('removes constraints before columns only when rollback is safe', async () => {
        qi.describeTable.mockResolvedValue(completeColumns)
        qi.showIndex.mockResolvedValue([makeIndex(codeIndex, ['movementCode'], true), makeIndex(undoIndex, ['UndoOfStockMovementId'], true)])
        qi.getForeignKeyReferencesForTable.mockResolvedValue([undoReference])
        await schemaMigration.down(qi, { QueryTypes })
        expect(qi.removeConstraint).toHaveBeenCalledWith(table, fkName)
        expect(qi.removeConstraint.mock.invocationCallOrder[0]).toBeLessThan(qi.removeIndex.mock.invocationCallOrder[0])
        const sql = qi.sequelize.query.mock.calls[1][0]
        expect(sql).toContain('SMALLINT UNSIGNED NOT NULL')
        expect(sql).toContain('DROP COLUMN `movementCode`')
        expect(qi.removeIndex.mock.invocationCallOrder[1]).toBeLessThan(qi.sequelize.query.mock.invocationCallOrder[1])
    })
})

describe('Stock movement query index migration', () => {
    it('adds replacements before dropping old FK indexes, preserving unrelated indexes', async () => {
        const indexes: Record<string, Index[]> = {
            [table]: [makeIndex('ItemId', ['ItemId']), makeIndex('idx_stock_movement_ref', ['refType', 'refId'])],
            tb_stock_movement_bundle: [makeIndex('BundleId', ['BundleId']), makeIndex('StockMovementId', ['StockMovementId'])],
        }
        qi.showIndex.mockImplementation(async (name: string) => [...indexes[name]])
        qi.addIndex.mockImplementation(async (name: string, fields: string[], options: { name: string }) => {
            indexes[name].push(makeIndex(options.name, fields))
        })
        await indexMigration.up(qi)
        expect(qi.addIndex).toHaveBeenCalledWith(table, ['ItemId', 'createdAt', 'id'], { name: 'idx_stock_movement_item_created_id' })
        expect(qi.addIndex).toHaveBeenCalledWith('tb_stock_movement_bundle', ['BundleId', 'StockMovementId'], { name: 'idx_stock_movement_bundle_bundle_movement' })
        expect(qi.removeIndex.mock.calls).toEqual([[table, 'ItemId'], ['tb_stock_movement_bundle', 'BundleId']])
        for (let position = 0; position < 2; position++) {
            expect(qi.addIndex.mock.invocationCallOrder[position]).toBeLessThan(qi.removeIndex.mock.invocationCallOrder[position])
        }
    })

    it('handles retry after MySQL has already removed redundant FK indexes', async () => {
        qi.showIndex.mockImplementation(async (name: string) => name === table
            ? [makeIndex('idx_stock_movement_item_created_id', ['ItemId', 'createdAt', 'id'])]
            : [makeIndex('idx_stock_movement_bundle_bundle_movement', ['BundleId', 'StockMovementId'])])
        await indexMigration.up(qi)
        expect(qi.addIndex).not.toHaveBeenCalled()
        expect(qi.removeIndex).not.toHaveBeenCalled()
    })

    it('refuses a replacement index with the wrong column order', async () => {
        qi.showIndex.mockResolvedValue([makeIndex('idx_stock_movement_item_created_id', ['createdAt', 'ItemId', 'id'])])
        await expect(indexMigration.up(qi)).rejects.toThrow('unexpected definition')
        expect(qi.removeIndex).not.toHaveBeenCalled()
    })

    it('restores FK-supporting single indexes before removing replacements', async () => {
        qi.showIndex.mockImplementation(async (name: string) => name === table
            ? [makeIndex('idx_stock_movement_item_created_id', ['ItemId', 'createdAt', 'id'])]
            : [makeIndex('idx_stock_movement_bundle_bundle_movement', ['BundleId', 'StockMovementId'])])
        await indexMigration.down(qi)
        expect(qi.addIndex.mock.calls).toEqual([
            ['tb_stock_movement_bundle', ['BundleId'], { name: 'BundleId' }],
            [table, ['ItemId'], { name: 'ItemId' }],
        ])
        for (let position = 0; position < 2; position++) {
            expect(qi.addIndex.mock.invocationCallOrder[position]).toBeLessThan(qi.removeIndex.mock.invocationCallOrder[position])
        }
    })
})
