import { describe, expect, it } from "vitest";
import { v7 as uuidv7 } from "uuid";
import { db, filters, useComplaintReportFixtures } from "./fixtures";
import { getCustomerComplaintSummaryUseCase as summary } from "../../../../../src/usecases/reports/customerComplaint/GetCustomerComplaintSummaryUseCase";

describe("CustomerComplaint Summary", () => {
  const f = useComplaintReportFixtures();
  const { order, claim } = f;

  it("counts multiple items in one claim separately, including different reasons", async () => {
    const { item } = await order();
    const second = await db().OrderItem.create({
      ...item.toJSON(),
      id: uuidv7(),
      ItemId: null,
      lengthMm: 2000,
      itemHash: uuidv7().replace(/-/g, "").slice(0, 32),
      itemCode: "REPORT-2000",
      displayOrder: 2,
    });
    const c = await claim(item);
    await db().OrderReplacementClaimItem.create({
      id: uuidv7(),
      OrderReplacementClaimId: c.header.id,
      OrderItemId: second.id,
      claimQty: 4,
      reasonCode: "CHIPPED_EDGES",
      displayOrder: 2,
    });
    const result = await summary.execute(filters);
    expect(result.totalComplaints).toBe(2);
    expect(result.statusCounts.underReview).toBe(2);
    expect(
      result.reasonDistribution.find(
        (row) => row.reasonCode === "CRACK_BROKEN_PANEL",
      ),
    ).toMatchObject({ count: 1, percentage: 50 });
    expect(
      result.reasonDistribution.find(
        (row) => row.reasonCode === "CHIPPED_EDGES",
      ),
    ).toMatchObject({ count: 1, percentage: 50 });
  });
});
