import { describe, expect, it } from "vitest";
import {
    movementBlocker,
    movementBalanceBlocker,
} from "../../../../src/usecases/inventoryMovement/PlanningInventoryMovementRules";
describe("locked Planning inventory eligibility", () => {
    it("closes all IN/re-IN after Validate, preferring the Lane reason", () => {
        for (const status of [
            "QR_GENERATED",
            "STOCK_OUT",
            "IN_STOCK",
            "INVALID",
        ]) {
            expect(movementBlocker("IN", status, true)).toBe(
                "PLANNING_LANE_VALIDATED",
            );
        }
        expect(movementBlocker("OUT", "IN_STOCK", true)).toBeNull();
    });
    it("permits whole-bundle IN/OUT cycles without allowing duplicate directions", () => {
        expect(movementBlocker("IN", "QR_GENERATED", false)).toBeNull();
        expect(movementBlocker("IN", "STOCK_OUT", false)).toBeNull();
        expect(movementBlocker("IN", "IN_STOCK", false)).toBe(
            "ALREADY_IN_STOCK",
        );
        expect(movementBlocker("OUT", "STOCK_OUT", false)).toBe(
            "INVALID_STATUS",
        );
        expect(movementBlocker("OUT", "QR_GENERATED", false)).toBe(
            "INVALID_STATUS",
        );
        expect(movementBlocker("IN", "INVALID", false)).toBe("INVALID_STATUS");
    });
    it("checks the entire eligible Item quantity before choosing any bundles", () => {
        expect(movementBalanceBlocker("OUT", 8, 9)).toBe("INSUFFICIENT_STOCK");
        expect(movementBalanceBlocker("OUT", 8, 8)).toBeNull();
        expect(movementBalanceBlocker("IN", 4294967295, 1)).toBe(
            "STOCK_LIMIT_EXCEEDED",
        );
        expect(movementBalanceBlocker("IN", 4294967294, 1)).toBeNull();
    });
});
