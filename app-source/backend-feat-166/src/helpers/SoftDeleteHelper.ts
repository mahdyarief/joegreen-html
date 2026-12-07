import { v7 as uuidv7 } from 'uuid'
import { Model, Op, Transaction } from 'sequelize'
import { SOFT_DELETE } from '../constants/AppConstants'

/**
 * Descriptor for a unique field that must be mutated before soft-delete.
 */
interface UniqueFieldMutation {
    field: string
    maxLength: number
}

interface BulkUniqueMutationRow {
    id: string
    values: Record<string, string>
}

type SoftDeleteModel = Model & {
    destroy(options?: { transaction?: Transaction }): Promise<void>
    restore(options?: { transaction?: Transaction }): Promise<void>
}

type ParanoidBulkModel = {
    restore(options: { where: Record<string, unknown>; transaction?: Transaction }): Promise<void>
}

/**
 * SoftDeleteHelper
 *
 * Centralizes shared soft-delete mechanics:
 * - build deleted-safe replacements for unique fields
 * - mutate unique fields for single-row or bulk soft-delete flows
 * - execute paranoid delete and restore operations inside caller-managed transactions
 */
export const softDeleteHelper = {
    /**
     * Build a deleted-safe unique value that still fits the target column.
     */
    buildDeletedUniqueValue(value: string, maxLength: number): string {
        const uniqueToken = uuidv7().replace(/-/g, '')
        const suffix = `${SOFT_DELETE.MARKER}${uniqueToken}`
        if (suffix.length >= maxLength) {
            // For short fields, keep the marker and the *tail* of the UUID token.
            // The tail carries more per-call entropy than the UUIDv7 timestamp-heavy prefix.
            const marker = SOFT_DELETE.MARKER.slice(0, Math.min(SOFT_DELETE.MARKER.length, maxLength))
            if (marker.length >= maxLength) {
                return marker
            }

            const remaining = maxLength - marker.length
            return `${marker}${uniqueToken.slice(-remaining)}`
        }

        const prefixLength = maxLength - suffix.length
        return `${value.slice(0, prefixLength)}${suffix}`
    },

    /**
     * Soft-delete one record by first mutating its unique fields, then
     * executing the paranoid delete in the same transaction.
     */
    async softDeleteWithUniqueMutation(
        record: Model,
        fields: UniqueFieldMutation[],
        transaction?: Transaction
    ): Promise<void> {
        const updateData: Record<string, string> = {}

        // Step 1: build deleted-safe replacements for each configured unique field.
        for (const { field, maxLength } of fields) {
            const value = record.get(field)
            if (typeof value === 'string' && value.length > 0) {
                updateData[field] = this.buildDeletedUniqueValue(value, maxLength)
            }
        }

        // Step 2: persist the mutated unique values in the same transaction.
        if (Object.keys(updateData).length > 0) {
            await record.update(updateData, { transaction })
        }

        // Step 3: trigger Sequelize paranoid delete.
        await record.destroy({ transaction })
    },

    /**
     * Soft-delete many rows in one SQL UPDATE using CASE WHEN for per-row unique
     * field mutation and a shared deleted timestamp.
     */
    async bulkSoftDeleteById(
        tableName: string,
        rows: BulkUniqueMutationRow[],
        transaction?: Transaction
    ): Promise<void> {
        if (rows.length === 0) {
            return
        }

        const fieldNames = Object.keys(rows[0].values)
        const ids = rows.map((row) => row.id)
        const now = new Date()
        const replacements: Record<string, unknown> = {
            ids,
            now,
        }

        const deletedAt = new Date()

        // Step 1: build one CASE expression per mutated column.
        const setClauses = fieldNames.map((field) => {
            const caseClauses: string[] = []

            rows.forEach((row, index) => {
                const idKey = `${field}_id_${index}`
                const valueKey = `${field}_value_${index}`

                caseClauses.push(`WHEN :${idKey} THEN :${valueKey}`)
                replacements[idKey] = row.id
                replacements[valueKey] = row.values[field]
            })

            return `
                ${field} = CASE id
                    ${caseClauses.join('\n                    ')}
                    ELSE ${field}
                END
            `
        })

        // Step 2: execute one bulk UPDATE constrained to the validated ids.
        const sql = `
            UPDATE ${tableName}
            SET
                ${setClauses.join(',\n                ')},
                deletedAt = :deletedAt,
                updatedAt = :now
            WHERE id IN (:ids)
        `

        replacements.deletedAt = deletedAt

        await DB_PRIMARY.sequelize.query(sql, {
            replacements,
            transaction,
        })
    },

    /**
     * Restore a single paranoid row within the caller transaction.
     */
    async restoreRecord(record: SoftDeleteModel, transaction?: Transaction): Promise<void> {
        await record.restore({ transaction })
    },

    /**
     * Soft-delete a single paranoid row within the caller transaction.
     */
    async softDeleteRecord(record: SoftDeleteModel, transaction?: Transaction): Promise<void> {
        await record.destroy({ transaction })
    },

    /**
     * Restore many paranoid rows in one bulk query constrained by id.
     */
    async bulkRestoreByIds(
        model: ParanoidBulkModel,
        ids: string[],
        transaction?: Transaction
    ): Promise<void> {
        await model.restore({
            where: {
                id: {
                    [Op.in]: ids,
                },
            },
            transaction,
        })
    },
}
