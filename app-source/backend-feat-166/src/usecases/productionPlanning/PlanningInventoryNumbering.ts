import { Transaction } from "sequelize";
import {
    INVENTORY_MOVEMENT as M,
    PLANNING_INVENTORY as I,
} from "../../constants/InventoryMovementConstants";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";
import { badRequest, internalError } from "../../helpers/ErrorHelper";
import { toSgDateOnly } from "../../helpers/TimeHelper";
import { checkedInteger } from "./PlanningArithmetic";
import { reservePlanningRanges, SequenceRequest } from "./PlanningSequence";

/** Capture before lock waits; use this same instant for Process/event persistence in the caller. */
export function captureInventoryNumbering(instant = new Date()) {
    if (!Number.isFinite(instant.getTime()))
        throw internalError("PlanningDataInconsistent");
    const capturedAt = new Date(instant.getTime());
    const day = toSgDateOnly(capturedAt);
    return {
        instant: capturedAt,
        day,
        month: day.slice(0, 7),
        suffix: day.slice(2).replace(/-/g, ""),
    };
}
export type InventoryNumberingContext = ReturnType<
    typeof captureInventoryNumbering
>;

export function dailyBundleSequenceRequest(
    itemCode: string,
    count: number,
    context: InventoryNumberingContext,
): SequenceRequest {
    if (!itemCode.trim()) throw badRequest("PlanningItemCodeMissing");
    if (
        itemCode.length > I.ITEM_CODE_MAX_LENGTH ||
        itemCode.toUpperCase().length > I.ITEM_CODE_MAX_LENGTH
    )
        throw badRequest("PlanningBundleCodeTooLong");
    return {
        name: P.BUNDLE_SEQUENCE_PREFIX + itemCode.toUpperCase(),
        period: context.day,
        count,
        minimum: I.BUNDLE_SEQUENCE_MIN,
        maximum: I.BUNDLE_SEQUENCE_MAX,
        itemCode,
    };
}

export function dailyPlanningBundleCode(
    itemCode: string,
    value: number,
    context: InventoryNumberingContext,
): string {
    dailyBundleSequenceRequest(itemCode, 1, context);
    checkedInteger(value, I.BUNDLE_SEQUENCE_MAX);
    if (value < I.BUNDLE_SEQUENCE_MIN)
        throw internalError("PlanningDataInconsistent");
    return `${itemCode}-${String(value).padStart(P.BUNDLE_SEQUENCE_PAD, "0")}-${context.suffix}`;
}

/** One reservation for all actual Item+Planning headers in one Item transaction. */
export async function reserveInventoryMovementCodes(
    count: number,
    context: InventoryNumberingContext,
    transaction: Transaction,
): Promise<string[]> {
    checkedInteger(count, M.MAX_SUBMIT_BUNDLES);
    if (!count) throw internalError("PlanningDataInconsistent");
    const prefix = `${M.CODE_PREFIX}-${context.month.slice(2).replace(/-/g, "")}-`;
    const [range] = await reservePlanningRanges(
        [
            {
                name: M.SEQUENCE_NAME,
                period: context.month,
                count,
                maximum: Math.min(
                    Number.MAX_SAFE_INTEGER,
                    10 ** (M.CODE_MAX_LENGTH - prefix.length) - 1,
                ),
            },
        ],
        transaction,
    );
    return Array.from(
        { length: count },
        (_, i) =>
            prefix + String(range.start + i).padStart(M.SEQUENCE_PAD, "0"),
    );
}
