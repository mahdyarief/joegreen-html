/**
 * ListStockMovementsUseCase - List stock movements with pagination and filters
 */
import { InferAttributes, literal, Op, WhereOptions } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { ListStockMovementsQuerySchema, ListStockMovementsQueryDto } from '../../schemas/StockMovementSchema'
import { StockMovementModel } from '../../models/StockMovementModel'
import { AccountModel } from '../../models/AccountModel'
import type { ItemModel } from '../../models/ItemModel'
import { toUtcRangeFromDateOnly } from '../../helpers/TimeHelper'
import { BC_INTEGRATION_OUTBOX, STOCK_MOVEMENT } from '../../constants/AppConstants'
import type { StockMovementUndoBlockerType } from '../../constants/AppConstants'
import type { StockMovementActor, StockMovementIdentity, StockMovementListUndoMetadata } from '../../types/StockMovement'
import { canActorUndo, getUndoMovementBlocker, getUndoStockProjection, isNeverAttemptedUndoOutbox, undoEligibility } from './helpers/StockMovementUndoEligibilityHelper'
import type { UndoOutbox } from './helpers/StockMovementUndoEligibilityHelper'

type StockMovementBcProductionEntryOutboxSummary = {
    id: number
    status: string
    attemptCount: number
    lastErrorCode: string | null
    lastErrorMessage: string | null
    bcDocumentNo: string | null
    bcEntryNo: string | null
    processedAt: Date | null
}

type StockMovementBcProductionEntryOutboxRow = StockMovementBcProductionEntryOutboxSummary &
    Pick<UndoOutbox, 'responsePayload' | 'nextRetryAt'> & { sourceId: string }

/** Public movement record enriched with creator and BC delivery state. */
type StockMovementListRecord = Record<string, unknown> & StockMovementListUndoMetadata & {
    CreatedByAccount: Pick<InferAttributes<AccountModel>, 'id' | 'fullName'> | null
    bcProductionEntryOutbox: StockMovementBcProductionEntryOutboxSummary | null
}

interface ListStockMovementsResult {
    count: number
    records: StockMovementListRecord[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListStockMovementsUseCase {
    /**
     * List stable ledger history with page-bounded creator, undo-link, stock and BC enrichment.
     * actions.undo exposes cheap preliminary gates only; bundle audits and subsequent BC checks
     * belong to preview/submit. A missing trusted actor cannot expose an enabled undo action.
     */
    async execute(query: unknown, actor?: StockMovementActor): Promise<ListStockMovementsResult> {
        const dto = validate(ListStockMovementsQuerySchema, query) as ListStockMovementsQueryDto

        const { StockMovement, Account, Item, BcIntegrationOutbox, sequelize } = DB_PRIMARY
        const hasUndoPermission = await canActorUndo(actor)

        // Step 1: build validated filters; movement-code prefixes use literal matching.
        const where: WhereOptions<StockMovementModel> & { [Op.and]?: ReturnType<typeof literal> } = {}

        if (dto.ItemId) {
            where.ItemId = dto.ItemId
        }

        if (dto.movementType) {
            where.movementType = dto.movementType
        }

        if (dto.refType) {
            where.refType = dto.refType
        }

        if (dto.search) {
            const isMovementCode = /^MOV-/i.test(dto.search.trim())
            const input = isMovementCode ? dto.search.trim().toUpperCase() : dto.search
            const escaped = input.replace(/[!%_]/g, (value) => `!${value}`)
            const pattern = isMovementCode ? `${escaped}%` : `%${escaped}%`
            const field = isMovementCode ? 'movementCode' : 'refCode'
            // Explicit escape character preserves literal user input, including wildcard symbols.
            where[Op.and] = literal(`\`StockMovementModel\`.\`${field}\` LIKE ${sequelize.escape(pattern)} ESCAPE '!'`)
        }

        if (dto.RefId) {
            where.refId = dto.RefId
        }

        if (dto.createdAt) {
            const { startUtc, endUtc } = toUtcRangeFromDateOnly(
                dto.createdAt,
                dto.timezone
            )
            where.createdAt = { [Op.between]: [new Date(startUtc), new Date(endUtc)] }
        }

        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        // Step 2: fetch a stable page and total, then enrich only the movements on that page.
        const [records, count]: [StockMovementModel[], number] = await Promise.all([
            StockMovement.findAll({
                where,
                // Load all page creators in the same query to avoid N+1 lookups.
                include: [
                    {
                        model: Account,
                        as: 'CreatedByAccount',
                        required: false,
                        attributes: ['id', 'fullName'],
                    },
                ],
                limit: pageSize,
                offset,
                order: [['createdAt', 'DESC'], ['id', 'DESC']],
            }),
            StockMovement.count({ where }),
        ])

        const pageNum = Math.ceil(count / pageSize)
        const stockMovementIds = records.map((record) => String(record.id))
        const outboxes: StockMovementBcProductionEntryOutboxRow[] = stockMovementIds.length > 0
            ? await BcIntegrationOutbox.findAll({
                where: {
                    flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.PRODUCTION_ENTRY,
                    sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.STOCK_MOVEMENT,
                    sourceId: stockMovementIds,
                },
                attributes: [
                    'id',
                    'sourceId',
                    'status',
                    'attemptCount',
                    'lastErrorCode',
                    'lastErrorMessage',
                    'bcDocumentNo',
                    'bcEntryNo',
                    'processedAt',
                    'nextRetryAt',
                    // Only the evidence bit is needed; never load upstream response bodies for this list.
                    [literal('IF(responsePayload IS NULL, NULL, 1)'), 'responsePayload'],
                ],
                order: [['id', 'ASC']],
            })
            : []
        const outboxMap = new Map<string, StockMovementBcProductionEntryOutboxSummary>()
        const bcBlockedIds = new Set<string>()

        for (const outbox of outboxes) {
            if (!isNeverAttemptedUndoOutbox(outbox, true)) bcBlockedIds.add(String(outbox.sourceId))
            outboxMap.set(outbox.sourceId, {
                id: Number(outbox.id),
                status: outbox.status,
                attemptCount: Number(outbox.attemptCount),
                lastErrorCode: outbox.lastErrorCode ?? null,
                lastErrorMessage: outbox.lastErrorMessage ?? null,
                bcDocumentNo: outbox.bcDocumentNo ?? null,
                bcEntryNo: outbox.bcEntryNo ?? null,
                processedAt: outbox.processedAt ?? null,
            })
        }

        // One relation query resolves both directions without loading full related movements.
        const pageIds = records.map((record) => record.id)
        const originalIds = records.map((record) => record.UndoOfStockMovementId).filter((id): id is number => id != null)
        const relationRows = pageIds.length ? await StockMovement.findAll({
            where: { [Op.or]: [
                { UndoOfStockMovementId: { [Op.in]: pageIds } },
                ...(originalIds.length ? [{ id: { [Op.in]: originalIds } }] : []),
            ] },
            attributes: ['id', 'movementCode', 'UndoOfStockMovementId'],
        }) : []
        const identities = new Map<string, StockMovementIdentity>()
        const undoneBy = new Map<string, StockMovementIdentity>()
        for (const row of relationRows) {
            const identity = { id: Number(row.id), movementCode: row.movementCode ?? null }
            identities.set(String(row.id), identity)
            if (row.UndoOfStockMovementId != null) undoneBy.set(String(row.UndoOfStockMovementId), identity)
        }
        const preliminaryBlockers = new Map<number, StockMovementUndoBlockerType | null>(records.map((record) => [
            record.id,
            !hasUndoPermission ? STOCK_MOVEMENT.UNDO_BLOCKER.UNDO_PERMISSION_REQUIRED :
                getUndoMovementBlocker(record, undoneBy.has(String(record.id))),
        ]))
        // Stock is only needed for records that pass permission and ledger-only gates.
        const itemIds = [...new Set(records
            .filter((record) => preliminaryBlockers.get(record.id) === null)
            .map((record) => record.ItemId))]
        const items: ItemModel[] = itemIds.length ? await Item.findAll({ where: { id: itemIds }, attributes: ['id', 'stockPcs'] }) : []
        const stockMap = new Map<string, number>(items.map((item) => [item.id, Number(item.stockPcs)]))

        // Step 3: derive display hints from bulk lookup maps; never query per returned record.
        return {
            count,
            records: records.map((record) => {
                let blocker = preliminaryBlockers.get(record.id) ?? null
                if (blocker === null) {
                    const stock = stockMap.get(record.ItemId)
                    const qty = Number(record.qty)
                    if (stock === undefined || !Number.isSafeInteger(stock) || stock < 0 || stock > STOCK_MOVEMENT.MAX_QTY ||
                        !Number.isSafeInteger(qty) || qty <= 0 || qty > STOCK_MOVEMENT.MAX_QTY) {
                        blocker = STOCK_MOVEMENT.UNDO_BLOCKER.BUNDLE_DATA_MISMATCH
                    } else {
                        const projection = getUndoStockProjection(record, stock)
                        if (projection.qtyAfter < 0) {
                            blocker = STOCK_MOVEMENT.UNDO_BLOCKER.INSUFFICIENT_STOCK
                        } else if (projection.qtyAfter > STOCK_MOVEMENT.MAX_QTY) {
                            blocker = STOCK_MOVEMENT.UNDO_BLOCKER.STOCK_LIMIT_EXCEEDED
                        } else if (bcBlockedIds.has(String(record.id))) {
                            blocker = STOCK_MOVEMENT.UNDO_BLOCKER.BC_UNDO_BLOCKED
                        }
                    }
                }
                const eligibility = undoEligibility(blocker)
                const plain: Record<string, unknown> = { ...record.get({ plain: true }) }
                delete plain.UndoOfStockMovementId
                delete plain.UndoOf
                delete plain.UndoneBy
                return {
                    ...plain,
                    id: Number(record.id),
                    movementCode: record.movementCode ?? null,
                    undoOf: record.UndoOfStockMovementId == null ? null : identities.get(String(record.UndoOfStockMovementId)) ?? null,
                    undoneBy: undoneBy.get(String(record.id)) ?? null,
                    undoReasonCode: record.undoReasonCode ?? null,
                    undoNote: record.undoNote ?? null,
                    actions: { undo: { canPreview: eligibility.canUndo, blockedReasonCode: eligibility.blockedReasonCode, blockedReasonMessage: eligibility.blockedReasonMessage } },
                    // Normalize an unloaded or missing optional association to the API null contract.
                    CreatedByAccount: record.CreatedByAccount
                        ? {
                            id: record.CreatedByAccount.id,
                            fullName: record.CreatedByAccount.fullName,
                        }
                        : null,
                    bcProductionEntryOutbox: outboxMap.get(String(record.id)) ?? null,
                }
            }),
            page: dto.page,
            pageSize,
            pageNum,
        }
    }
}

export const listStockMovementsUseCase = new ListStockMovementsUseCase()
