import { QueryTypes, Transaction } from 'sequelize'
import { ROLE_ID } from '../../constants/AppConstants'
import { accessDenied, internalError } from '../../helpers/ErrorHelper'
import { toSgDateOnly } from '../../helpers/TimeHelper'
import { validate } from '../../helpers/ZodHelper'
import { BackfillStockMovementCodesSchema } from '../../schemas/StockMovementSchema'
import type { StockMovementActor, BackfillStockMovementCodesResult } from '../../types/StockMovement'
import { allocateStockMovementCodes } from './helpers/StockMovementCodeHelper'
import type { StockMovementModel } from '../../models/StockMovementModel'

export class BackfillStockMovementCodesUseCase {
    /**
     * Assign permanent codes to one bounded Admin-only batch of uncoded legacy movements.
     * Historical createdAt determines the APP_TZ sequence month; business data and timestamps stay intact.
     * Repeat until processedCount is zero. A fully stale concurrent batch fails rather than
     * reporting a false completion; sequence reservations and updates roll back together.
     */
    async execute(input: { data: unknown; actor: StockMovementActor }): Promise<BackfillStockMovementCodesResult> {
        // Explicit Admin boundary also applies when RBAC enforcement is disabled.
        if (input.actor?.RoleId !== ROLE_ID.ADMIN) {
            throw accessDenied('InsufficientPermission')
        }
        const dto = validate(BackfillStockMovementCodesSchema, input.data === undefined ? {} : input.data)
        const { StockMovement, sequelize } = DB_PRIMARY
        // Step 1: select bounded candidates without locking the null-code index gap.
        const candidates: StockMovementModel[] = await StockMovement.findAll({
            where: { movementCode: null },
            attributes: ['id'],
            order: [['id', 'ASC']],
            limit: dto.limit,
        })
        if (candidates.length === 0) return { processedCount: 0 }

        return sequelize.transaction(async (transaction: Transaction) => {
            // Step 2: lock exact candidate IDs and discard rows already coded by another caller.
            const locked: StockMovementModel[] = await StockMovement.findAll({
                where: { id: candidates.map((row) => row.id) },
                attributes: ['id', 'movementCode', 'createdAt'],
                order: [['id', 'ASC']],
                transaction,
                lock: transaction.LOCK.UPDATE,
            })
            const rows = locked.filter((row) => row.movementCode === null)
            // A stale concurrent batch is not proof the entire backlog is empty.
            if (rows.length === 0) {
                throw internalError('StockMovementCodeBackfillCandidatesChanged')
            }

            // Step 3: reserve historical monthly ranges in a consistent order across callers.
            const groups = new Map<string, typeof rows>()
            for (const row of rows) {
                const period = toSgDateOnly(row.createdAt).slice(0, 7)
                const group = groups.get(period) ?? []
                group.push(row)
                groups.set(period, group)
            }

            const replacements: Record<string, string | number | number[]> = { ids: rows.map((row) => row.id) }
            const clauses: string[] = []
            // Sorting periods prevents sequence-lock inversions between multi-period batches.
            for (const period of [...groups.keys()].sort()) {
                const group = groups.get(period)!
                const codes = await allocateStockMovementCodes(group.length, transaction, group[0].createdAt)
                for (let index = 0; index < group.length; index++) {
                    const key = clauses.length
                    replacements[`id${key}`] = group[index].id
                    replacements[`code${key}`] = codes[index]
                    clauses.push(`WHEN :id${key} THEN :code${key}`)
                }
            }

            // Step 4: update codes in one bounded statement without changing audit timestamps.
            const [, affected] = await sequelize.query(
                `UPDATE tb_stock_movement SET movementCode = CASE id ${clauses.join(' ')} ELSE movementCode END
                 WHERE id IN (:ids) AND movementCode IS NULL`,
                { replacements, type: QueryTypes.UPDATE, transaction }
            )
            if (affected !== rows.length) throw internalError('InternalServerError')
            return { processedCount: affected }
        })
    }
}

export const backfillStockMovementCodesUseCase = new BackfillStockMovementCodesUseCase()
