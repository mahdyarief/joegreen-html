'use strict'

const TABLE = 'tb_stock_movement'
const FK_NAME = 'fk_stock_movement_undo_of'
const NEW_COLUMNS = {
    movementCode: "VARCHAR(30) NULL COMMENT 'Permanent monthly movement code; null until legacy backfill'",
    UndoOfStockMovementId: "BIGINT UNSIGNED NULL COMMENT 'Original movement compensated by this entry; null for normal movements'",
    undoReasonCode: "VARCHAR(32) NULL COMMENT 'Mandatory reason for a compensation; null for normal movements'",
    undoNote: "VARCHAR(255) NULL COMMENT 'Optional compensation note'",
}
const COLUMN_TYPES = {
    movementCode: /^VARCHAR\(30\)$/i,
    UndoOfStockMovementId: /^BIGINT(?:\(\d+\))? UNSIGNED$/i,
    undoReasonCode: /^VARCHAR\(32\)$/i,
    undoNote: /^VARCHAR\(255\)$/i,
}
const UNIQUE_INDEXES = [
    { name: 'idx_stock_movement_code_unique', field: 'movementCode' },
    { name: 'idx_stock_movement_undo_of_unique', field: 'UndoOfStockMovementId' },
]

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    /** Pause movement writes during DDL; MySQL does not roll back the whole migration. */
    async up(queryInterface) {
        const columns = await queryInterface.describeTable(TABLE)
        if (!columns.qty || columns.qty.allowNull || !/^(?:SMALLINT|INT|INTEGER)(?:\(\d+\))? UNSIGNED$/i.test(columns.qty.type)) {
            throw new Error('tb_stock_movement.qty has an unexpected definition. Review schema drift before migration.')
        }
        const changes = /^SMALLINT/i.test(columns.qty.type)
            ? ["MODIFY COLUMN `qty` INT UNSIGNED NOT NULL COMMENT 'Moved quantity (pcs)'"]
            : []
        for (const [name, definition] of Object.entries(NEW_COLUMNS)) {
            if (!columns[name]) {
                changes.push(`ADD COLUMN \`${name}\` ${definition}`)
            } else if (!columns[name].allowNull || !COLUMN_TYPES[name].test(columns[name].type)) {
                throw new Error(`${TABLE}.${name} has an unexpected definition. Review schema drift before retrying.`)
            }
        }
        if (changes.length > 0) {
            await queryInterface.sequelize.query(`ALTER TABLE \`${TABLE}\` ${changes.join(', ')}`)
        }

        const indexes = await queryInterface.showIndex(TABLE)
        for (const { name, field } of UNIQUE_INDEXES) {
            const existing = indexes.find((index) => index.name === name)
            if (existing) {
                if (!existing.unique || existing.fields.length !== 1 || existing.fields[0].attribute !== field || existing.fields[0].length) {
                    throw new Error(`${name} has an unexpected definition. Review schema drift before retrying.`)
                }
            } else {
                await queryInterface.addIndex(TABLE, [field], { name, unique: true })
            }
        }

        // Add the unique FK-supporting index first to avoid a redundant automatic index.
        const references = await queryInterface.getForeignKeyReferencesForTable(TABLE)
        const existing = references.find((reference) => reference.columnName === 'UndoOfStockMovementId' || reference.constraintName === FK_NAME)
        if (existing) {
            if (existing.constraintName !== FK_NAME || existing.columnName !== 'UndoOfStockMovementId' || existing.referencedTableName !== TABLE || existing.referencedColumnName !== 'id') {
                throw new Error(`${FK_NAME} has an unexpected definition. Review schema drift before retrying.`)
            }
        } else {
            await queryInterface.addConstraint(TABLE, {
                fields: ['UndoOfStockMovementId'],
                type: 'foreign key',
                name: FK_NAME,
                references: { table: TABLE, field: 'id' },
                onDelete: 'RESTRICT',
                onUpdate: 'RESTRICT',
            })
        }
    },

    /** Refuse destructive rollback after code/undo metadata or widened quantities are used. */
    async down(queryInterface, Sequelize) {
        const columns = await queryInterface.describeTable(TABLE)
        const presentColumns = Object.keys(NEW_COLUMNS).filter((name) => columns[name])
        const predicates = ['`qty` > 65535', ...presentColumns.map((name) => `\`${name}\` IS NOT NULL`)]
        const incompatible = await queryInterface.sequelize.query(
            `SELECT id FROM \`${TABLE}\` WHERE ${predicates.join(' OR ')} LIMIT 1`,
            { type: Sequelize.QueryTypes.SELECT }
        )
        if (incompatible.length > 0) {
            throw new Error('Cannot roll back stock movement code/undo schema: populated metadata or qty above 65535 exists. Preserve audit data and use a reviewed forward migration. No data is truncated or deleted.')
        }

        const references = await queryInterface.getForeignKeyReferencesForTable(TABLE)
        if (references.some((reference) => reference.constraintName === FK_NAME)) {
            await queryInterface.removeConstraint(TABLE, FK_NAME)
        }
        const indexes = await queryInterface.showIndex(TABLE)
        for (const { name } of UNIQUE_INDEXES) {
            if (indexes.some((index) => index.name === name)) {
                await queryInterface.removeIndex(TABLE, name)
            }
        }

        const changes = ["MODIFY COLUMN `qty` SMALLINT UNSIGNED NOT NULL COMMENT 'Moved quantity (pcs)'"]
        changes.push(...presentColumns.map((name) => `DROP COLUMN \`${name}\``))
        await queryInterface.sequelize.query(`ALTER TABLE \`${TABLE}\` ${changes.join(', ')}`)
    },
}
