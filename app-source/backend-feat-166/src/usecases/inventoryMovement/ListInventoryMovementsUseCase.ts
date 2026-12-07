import { QueryTypes } from "sequelize";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { toUtcRangeFromDateOnly } from "../../helpers/TimeHelper";
import { ListInventoryMovementsQuerySchema } from "../../schemas/PlanningInventorySchema";
import { INVENTORY_MOVEMENT as M } from "../../constants/InventoryMovementConstants";
import type {
    InventoryMovementHistoryPage,
    InventoryMovementHistoryRecord,
} from "../../types/PlanningInventoryContracts";
import {
    integer,
    positive,
    utc,
    inconsistentPlanning,
} from "../productionPlanning/PlanningSavedRead";

interface MovementRow {
    id: number | string;
    movementCode: string;
    ItemId: string;
    movementType: string;
    qty: number | string;
    qtyBefore: number | string;
    qtyAfter: number | string;
    refType: string;
    refId: string;
    refCode: string;
    createdAt: string | Date;
    actorId: string | null;
    actorName: string | null;
}
export class ListInventoryMovementsUseCase {
    /** Two independent primary reads; Item header remains the existing separate endpoint. */
    async execute(query: unknown): Promise<InventoryMovementHistoryPage> {
        const dto = validateAllOrThrow(
            ListInventoryMovementsQuerySchema,
            query,
        );
        const filters = ["m.ItemId = :ItemId"];
        const replacements: Record<string, string | number> = {
            ItemId: dto.ItemId,
        };
        if (dto.search) {
            const isMovement = /^MV-/i.test(dto.search);
            const input = isMovement ? dto.search.toUpperCase() : dto.search;
            const escaped = input.replace(/[!%_]/g, (value) => "!" + value);
            replacements.search = isMovement
                ? escaped + "%"
                : "%" + escaped + "%";
            filters.push(
                `m.${isMovement ? "movementCode" : "refCode"} LIKE :search ESCAPE '!'`,
            );
        }
        if (dto.createdAt) {
            const bounds = toUtcRangeFromDateOnly(dto.createdAt, dto.timezone);
            // Raw MySQL replacements serialize Date using the host timezone.
            // Bind zone-less UTC text, matching the existing Stock Report SQL pattern.
            replacements.startUtc = bounds.startUtc
                .replace("T", " ")
                .replace("Z", "");
            replacements.endUtc = bounds.endUtc
                .replace("T", " ")
                .replace("Z", "");
            filters.push("m.createdAt >= :startUtc AND m.createdAt <= :endUtc");
        }
        const where = " WHERE " + filters.join(" AND ");
        const [rows, counts]: [
            MovementRow[],
            Array<{ count: number | string }>,
        ] = await Promise.all([
            DB_PRIMARY.sequelize.query<MovementRow>(
                `SELECT m.id, m.movementCode, m.ItemId, m.movementType, m.qty, m.qtyBefore, m.qtyAfter,
                    m.refType, m.refId, m.refCode, m.createdAt, a.id AS actorId, a.fullName AS actorName
                 FROM tb_inventory_movement m LEFT JOIN tb_account a ON a.id = m.CreatedByAccountId` +
                    where +
                    " ORDER BY m.createdAt DESC, m.id DESC LIMIT :limit OFFSET :offset",
                {
                    replacements: {
                        ...replacements,
                        limit: dto.pageSize,
                        offset: (dto.page - 1) * dto.pageSize,
                    },
                    type: QueryTypes.SELECT,
                    useMaster: true,
                },
            ),
            DB_PRIMARY.sequelize.query<{ count: number | string }>(
                "SELECT COUNT(*) AS count FROM tb_inventory_movement m" + where,
                { replacements, type: QueryTypes.SELECT, useMaster: true },
            ),
        ]);
        if (rows.length > dto.pageSize || counts.length !== 1)
            throw inconsistentPlanning();
        const count = integer(counts[0].count);
        const records = rows.map((row): InventoryMovementHistoryRecord => {
            const qty = positive(row.qty, M.MAX_STOCK_PCS),
                qtyBefore = integer(row.qtyBefore, M.MAX_STOCK_PCS),
                qtyAfter = integer(row.qtyAfter, M.MAX_STOCK_PCS),
                createdAt = utc(row.createdAt);
            if (
                row.ItemId.toLowerCase() !== dto.ItemId.toLowerCase() ||
                !row.movementCode ||
                !row.refId ||
                !row.refCode ||
                row.refType !== "PRODUCTION_PLANNING" ||
                (row.movementType !== "IN" && row.movementType !== "OUT") ||
                !createdAt ||
                qtyAfter !==
                    qtyBefore + (row.movementType === "IN" ? qty : -qty)
            )
                throw inconsistentPlanning();
            return {
                id: positive(row.id),
                movementCode: row.movementCode,
                ItemId: row.ItemId,
                movementType: row.movementType,
                qty,
                qtyBefore,
                qtyAfter,
                refType: "PRODUCTION_PLANNING",
                refId: row.refId,
                refCode: row.refCode,
                createdAt,
                CreatedByAccount:
                    row.actorId && row.actorName !== null
                        ? { id: row.actorId, fullName: row.actorName }
                        : null,
            };
        });
        return {
            count,
            records,
            page: dto.page,
            pageSize: dto.pageSize,
            pageNum: Math.ceil(count / dto.pageSize),
        };
    }
}
export const listInventoryMovementsUseCase =
    new ListInventoryMovementsUseCase();
