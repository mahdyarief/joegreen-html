import { INVENTORY_MOVEMENT as M } from "../../constants/InventoryMovementConstants";
import type {
    InventoryMovementReason,
    InventoryMovementType,
} from "../../constants/InventoryMovementConstants";

/** Eligibility is evaluated from authoritative locked facts, never a scan preview. */
export function movementBlocker(
    type: InventoryMovementType,
    status: string | null,
    validated: boolean,
): InventoryMovementReason | null {
    if (type === "IN" && validated) return M.REASON.PLANNING_LANE_VALIDATED;
    if (type === "IN") {
        if (status === "IN_STOCK") return M.REASON.ALREADY_IN_STOCK;
        return status === "QR_GENERATED" || status === "STOCK_OUT"
            ? null
            : M.REASON.INVALID_STATUS;
    }
    return status === "IN_STOCK" ? null : M.REASON.INVALID_STATUS;
}
export function movementBalanceBlocker(
    type: InventoryMovementType,
    balance: number,
    qty: number,
): InventoryMovementReason | null {
    if (type === "OUT" && qty > balance) return M.REASON.INSUFFICIENT_STOCK;
    if (type === "IN" && qty > M.MAX_STOCK_PCS - balance)
        return M.REASON.STOCK_LIMIT_EXCEEDED;
    return null;
}
