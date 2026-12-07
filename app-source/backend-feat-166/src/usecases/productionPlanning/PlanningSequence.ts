import { QueryTypes, Transaction } from "sequelize";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";
import {
    badRequest,
    badRequestWithParams,
    internalError,
} from "../../helpers/ErrorHelper";
import { checkedInteger } from "./PlanningArithmetic";
import { nowSg, toSgDateOnly } from "../../helpers/TimeHelper";
import { comparePlanningKeys } from "./PlanningCanonical";

export interface SequenceRequest {
    name: string;
    period: string;
    count: number;
    maximum: number;
    itemCode?: string;
    /** First issued value for a newly created key; existing keys increment by count only. */
    minimum?: number;
}
export interface SequenceRange {
    name: string;
    period: string;
    start: number;
    end: number;
}
/** Preserve full sequence identity without ambiguous string concatenation. */
const tupleKey = (name: string, period: string) =>
    JSON.stringify([name, period]);

/**
 * Reserve contiguous ranges using sorted, full (name, period) keys in bounded chunks.
 * Each upsert/read pair uses the caller's transaction and retains locks until completion.
 * Propagate exhaustion/errors out of that transaction so every reservation rolls back.
 */
export async function reservePlanningRanges(
    requests: SequenceRequest[],
    transaction: Transaction,
): Promise<SequenceRange[]> {
    if (!transaction) throw internalError("PlanningDataInconsistent");
    if (requests.length > P.MAX_SOURCES + 1)
        throw internalError("PlanningDataInconsistent");
    const seen = new Set<string>();
    const ordered = requests
        .map((r) => {
            if (
                !r.name ||
                r.name.length > P.SEQUENCE_NAME_MAX_LENGTH ||
                !r.period ||
                r.period.length > 10 ||
                seen.has(tupleKey(r.name, r.period))
            )
                throw internalError("PlanningDataInconsistent");
            checkedInteger(r.count, P.MAX_BUNDLES);
            checkedInteger(r.maximum);
            checkedInteger(r.minimum ?? 1, r.maximum);
            if ((r.minimum ?? 1) < 1)
                throw internalError("PlanningDataInconsistent");
            if (!r.count || !r.maximum)
                throw internalError("PlanningDataInconsistent");
            if (!Number.isSafeInteger((r.minimum ?? 1) - 1 + r.count))
                throw internalError("PlanningDataInconsistent");
            seen.add(tupleKey(r.name, r.period));
            return { ...r };
        })
        .sort(
            (a, b) =>
                comparePlanningKeys(a.name, b.name) ||
                comparePlanningKeys(a.period, b.period),
        );
    const ranges: SequenceRange[] = [];
    for (let offset = 0; offset < ordered.length; offset += 100) {
        const chunk = ordered.slice(offset, offset + 100);
        const replacements: Record<string, string | number> = {};
        chunk.forEach((r, i) => {
            replacements["name" + i] = r.name;
            replacements["period" + i] = r.period;
            replacements["count" + i] = r.count;
            replacements["initial" + i] = (r.minimum ?? 1) - 1 + r.count;
        });
        await DB_PRIMARY.sequelize.query(
            "INSERT INTO tb_sequence (name, period, currentValue) VALUES " +
                chunk
                    .map(
                        (_, i) =>
                            "(:name" +
                            i +
                            ", :period" +
                            i +
                            ", :initial" +
                            i +
                            ")",
                    )
                    .join(", ") +
                // A new daily key seeds minimum-1 + count; an existing key adds count only.
                // Using VALUES(currentValue) here would re-add the 999 offset on every Process.
                " ON DUPLICATE KEY UPDATE currentValue = currentValue + CASE " +
                chunk
                    .map(
                        (_, i) =>
                            `WHEN name = :name${i} AND period = :period${i} THEN :count${i}`,
                    )
                    .join(" ") +
                " ELSE 0 END",
            { replacements, transaction },
        );
        // The upsert owns these row locks; a current read avoids an earlier repeatable-read snapshot.
        const rows: Array<{
            name: string;
            period: string;
            currentValue: string | number;
        }> = await DB_PRIMARY.sequelize.query<{
            name: string;
            period: string;
            currentValue: string | number;
        }>(
            "SELECT name, period, currentValue FROM tb_sequence WHERE " +
                chunk
                    .map(
                        (_, i) =>
                            "(name = :name" +
                            i +
                            " AND period = :period" +
                            i +
                            ")",
                    )
                    .join(" OR ") +
                " ORDER BY name, period FOR UPDATE",
            { replacements, transaction, type: QueryTypes.SELECT },
        );
        const endings = new Map(
            rows.map((row) => [
                tupleKey(row.name, row.period),
                String(row.currentValue),
            ]),
        );
        for (const r of chunk) {
            const raw = endings.get(tupleKey(r.name, r.period));
            if (!raw || !/^\d+$/.test(raw))
                throw internalError("PlanningDataInconsistent");
            const end = BigInt(raw);
            if (end > BigInt(r.maximum)) {
                if (r.itemCode)
                    throw badRequestWithParams(
                        "PlanningBundleSequenceExhausted",
                        { itemCode: r.itemCode },
                    );
                throw badRequest("PlanningCodeExhausted");
            }
            if (end < BigInt(r.count) + BigInt((r.minimum ?? 1) - 1))
                throw internalError("PlanningDataInconsistent");
            ranges.push({
                name: r.name,
                period: r.period,
                start: Number(end) - r.count + 1,
                end: Number(end),
            });
        }
    }
    return ranges;
}

/** Validate the trusted item code against planning's separate namespace and exhaustion limit. */
export function bundleSequenceRequest(
    itemCode: string,
    count: number,
): SequenceRequest {
    if (!itemCode.trim()) throw badRequest("PlanningItemCodeMissing");
    if (itemCode.length > P.PROCESS_ITEM_CODE_MAX_LENGTH)
        throw badRequest("PlanningBundleCodeTooLong");
    return {
        name: P.BUNDLE_SEQUENCE_PREFIX + itemCode,
        period: P.BUNDLE_SEQUENCE_PERIOD,
        count,
        maximum: P.BUNDLE_SEQUENCE_MAX,
        itemCode,
    };
}

/** Format an already-reserved planning bundle number; this function does not advance counters. */
export function planningBundleCode(itemCode: string, value: number): string {
    bundleSequenceRequest(itemCode, 1);
    checkedInteger(value, P.BUNDLE_SEQUENCE_MAX);
    if (!value) throw internalError("PlanningDataInconsistent");
    return (
        P.BUNDLE_CODE_PREFIX +
        "-" +
        itemCode +
        "-" +
        String(value).padStart(P.BUNDLE_SEQUENCE_PAD, "0")
    );
}

/** Capture once outside range reservation; due date never determines the period. */
export function planningHeaderNumbering(instant?: Date) {
    const day = instant ? toSgDateOnly(instant) : null;
    const date = day ? null : nowSg();
    const year = day ? day.slice(0, 4) : String(date!.getFullYear());
    const month = day
        ? day.slice(5, 7)
        : String(date!.getMonth() + 1).padStart(2, "0");
    const prefix = P.HEADER_CODE_PREFIX + "-" + year.slice(-2) + month + "-";
    return {
        request: {
            name: P.HEADER_SEQUENCE_NAME,
            period: year + "-" + month,
            count: 1,
            maximum: Math.min(
                Number.MAX_SAFE_INTEGER,
                10 ** (P.CODE_MAX_LENGTH - prefix.length) - 1,
            ),
        },
        /** Format a reserved counter with the captured month; never reserve another value here. */
        format(value: number) {
            checkedInteger(value);
            const code =
                prefix + String(value).padStart(P.HEADER_SEQUENCE_PAD, "0");
            if (!value || code.length > P.CODE_MAX_LENGTH)
                throw badRequest("PlanningCodeExhausted");
            return code;
        },
    };
}
