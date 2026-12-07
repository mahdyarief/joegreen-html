import { toUtcSql } from "../../helpers/TimeHelper";
import { QueryTypes, Transaction } from "sequelize";
import { v7 as uuidv7 } from "uuid";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";
import { PLANNING_INVENTORY } from "../../constants/InventoryMovementConstants";
import { internalError } from "../../helpers/ErrorHelper";
import { comparePlanningKeys } from "./PlanningCanonical";

/** Trusted, validated SO/WITHOUT_SO/EXTRA snapshots, never client-selected Item IDs. */
export interface PlanningItemIdentity {
    itemCodeSnapshot: string;
    ProductMasterId: string;
    lengthMm: number | null;
}

interface ItemRow {
    id: string;
    itemCode: string;
    ProductMasterId: string;
    lengthMm: number | null;
}

/** BC code normalization is uppercase; retain the original snapshot in returned sources. */
const itemKey = (code: string): string => code.toUpperCase();
const inconsistent = () => internalError("PlanningDataInconsistent");

/**
 * Resolve at most 100 Sources through the primary caller transaction. All-existing:
 * one read. Missing: one additional bulk no-op insert and one current/locking read.
 * This helper never commits, rolls back or retries: every failure must escape the
 * caller's Process transaction. It does not bind saved Sources or regenerate codes.
 */
export async function resolvePlanningItems<T extends PlanningItemIdentity>(
    sources: readonly T[],
    transaction: Transaction,
): Promise<Array<T & { ItemId: string }>> {
    if (!transaction || sources.length > P.MAX_SOURCES) throw inconsistent();
    const identities = new Map<string, PlanningItemIdentity>();
    for (const source of sources) {
        if (
            typeof source.itemCodeSnapshot !== "string" ||
            !source.itemCodeSnapshot ||
            source.itemCodeSnapshot.length >
                PLANNING_INVENTORY.ITEM_CODE_MAX_LENGTH ||
            source.itemCodeSnapshot.trim() !== source.itemCodeSnapshot ||
            typeof source.ProductMasterId !== "string" ||
            !source.ProductMasterId ||
            (source.lengthMm !== null &&
                (!Number.isInteger(source.lengthMm) ||
                    source.lengthMm <= 0 ||
                    source.lengthMm > 65535))
        )
            throw inconsistent();
        const key = itemKey(source.itemCodeSnapshot);
        if (key.length > PLANNING_INVENTORY.ITEM_CODE_MAX_LENGTH)
            throw inconsistent();
        const previous = identities.get(key);
        if (
            previous &&
            (previous.ProductMasterId.toLowerCase() !==
                source.ProductMasterId.toLowerCase() ||
                previous.lengthMm !== source.lengthMm)
        )
            throw inconsistent();
        identities.set(key, source);
    }
    const codes = [...identities.keys()].sort(comparePlanningKeys);
    if (!codes.length) return [];

    const read = (itemCodes: string[], current: boolean) =>
        DB_PRIMARY.sequelize.query<ItemRow>(
            "SELECT id, itemCode, ProductMasterId, lengthMm FROM tb_item " +
                "WHERE itemCode IN (:itemCodes) ORDER BY itemCode" +
                (current ? " FOR UPDATE" : ""),
            {
                replacements: { itemCodes },
                transaction,
                type: QueryTypes.SELECT,
                useMaster: true,
            },
        );
    const winners = new Map<string, ItemRow>();
    const verify = (
        rows: ItemRow[],
        expectedCodes: string[],
        complete: boolean,
    ) => {
        const expected = new Set(expectedCodes);
        const seen = new Set<string>();
        for (const row of rows) {
            if (typeof row.itemCode !== "string") throw inconsistent();
            const key = itemKey(row.itemCode);
            const identity = identities.get(key);
            if (
                !expected.has(key) ||
                seen.has(key) ||
                !identity ||
                typeof row.id !== "string" ||
                !row.id ||
                typeof row.ProductMasterId !== "string" ||
                row.ProductMasterId.toLowerCase() !==
                    identity.ProductMasterId.toLowerCase() ||
                row.lengthMm !== identity.lengthMm
            )
                throw inconsistent();
            seen.add(key);
            winners.set(key, row);
        }
        if (complete && seen.size !== expected.size) throw inconsistent();
    };
    verify(await read(codes, false), codes, false);
    const missing = codes.filter((code) => !winners.has(code));
    if (missing.length) {
        const replacements: Record<string, string | number | null> = {
            now: toUtcSql(new Date()),
        };
        const values = missing.map((code, i) => {
            const identity = identities.get(code)!;
            replacements["id" + i] = uuidv7();
            replacements["code" + i] = code;
            replacements["product" + i] = identity.ProductMasterId;
            replacements["length" + i] = identity.lengthMm;
            return `(:id${i}, :product${i}, :code${i}, :length${i}, 0, NULL, :now, :now)`;
        });
        await DB_PRIMARY.sequelize.query(
            "INSERT INTO tb_item " +
                "(id, ProductMasterId, itemCode, lengthMm, stockPcs, externalKey, createdAt, updatedAt) VALUES " +
                values.join(", ") +
                " ON DUPLICATE KEY UPDATE id = tb_item.id",
            { replacements, transaction, type: QueryTypes.INSERT },
        );
        // Never trust generated candidate IDs or bulk-insert results after a race.
        verify(await read(missing, true), missing, true);
    }
    return sources.map((source) => ({
        ...source,
        ItemId: winners.get(itemKey(source.itemCodeSnapshot))!.id,
    }));
}
