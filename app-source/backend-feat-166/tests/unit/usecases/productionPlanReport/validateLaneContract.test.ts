import { describe, expect, it } from "vitest";
import { validateLaneConflict } from "../../../../src/usecases/productionPlanReport/ValidateProductionPlanReportLaneUseCase";
describe("Validate Lane conflict precedence", () => {
    it("prefers already validated, then completed, then zero IN, then stale progress", () => {
        expect(validateLaneConflict(true, 10, 10, 1)?.code).toBe(
            "PLAN_REPORT_LANE_ALREADY_VALIDATED",
        );
        expect(validateLaneConflict(false, 10, 10, 1)?.code).toBe(
            "PLAN_REPORT_LANE_COMPLETED",
        );
        expect(validateLaneConflict(false, 0, 10, 1)?.code).toBe(
            "PLAN_REPORT_LANE_NO_STOCK_IN",
        );
        expect(validateLaneConflict(false, 2, 10, 1)?.code).toBe(
            "PLAN_REPORT_PROGRESS_CHANGED",
        );
        expect(validateLaneConflict(false, 2, 10, 2)).toBeNull();
    });
});
