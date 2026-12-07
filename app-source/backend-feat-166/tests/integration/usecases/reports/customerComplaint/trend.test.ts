import { describe, expect, it } from "vitest";
import { filters, useComplaintReportFixtures } from "./fixtures";
import { getCustomerComplaintTrendUseCase as trend } from "../../../../../src/usecases/reports/customerComplaint/GetCustomerComplaintTrendUseCase";

describe("CustomerComplaint Trend", () => {
  const f = useComplaintReportFixtures();
  const { order, claim } = f;

  it("uses submission dates/current status, not reviewedAt, with zero-filled weekly/monthly series", async () => {
    const { item } = await order();
    const approved = await claim(item, "APPROVED", 7, "CHIPPED_EDGES", {
      reviewedAt: new Date("2026-11-15T00:00:00Z"),
    });
    const daily = await trend.execute(filters);
    expect(daily).toHaveLength(9);
    expect(daily.find((row) => row.period === "2026-10-02")).toMatchObject({
      complaintsReceived: 1,
      approvedReplacementClaims: 1,
    });
    expect(daily.find((row) => row.period === "2026-10-01")).toMatchObject({
      complaintsReceived: 0,
      approvedReplacementClaims: 0,
    });
    expect(
      (await trend.execute({ ...filters, granularity: "weekly" }))[0].period,
    ).toBe("2026-09-28");
    expect(await trend.execute({ ...filters, granularity: "monthly" })).toEqual(
      [
        {
          period: "2026-10",
          complaintsReceived: 1,
          approvedReplacementClaims: 1,
        },
      ],
    );
    await approved.header.update({ status: "CANCELLED" });
    expect(
      (await trend.execute(filters)).reduce(
        (sum, row) => sum + row.approvedReplacementClaims,
        0,
      ),
    ).toBe(0);
  });
});
