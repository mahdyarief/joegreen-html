import { describe, expect, it } from "vitest";
import { filters, useComplaintReportFixtures } from "./fixtures";
import { getCustomerComplaintSummaryUseCase as summary } from "../../../../../src/usecases/reports/customerComplaint/GetCustomerComplaintSummaryUseCase";
import { getCustomerComplaintTrendUseCase as trend } from "../../../../../src/usecases/reports/customerComplaint/GetCustomerComplaintTrendUseCase";
import { getCustomerComplaintTopProductsUseCase as top } from "../../../../../src/usecases/reports/customerComplaint/GetCustomerComplaintTopProductsUseCase";
import { listCustomerComplaintDetailsUseCase as details } from "../../../../../src/usecases/reports/customerComplaint/ListCustomerComplaintDetailsUseCase";

describe("CustomerComplaint Cross-Endpoint Consistency", () => {
  const f = useComplaintReportFixtures();
  const { order, claim } = f;

  it("counts repeated claim items and both claim types, excludes SUBMITTED across every endpoint", async () => {
    const { item } = await order();
    for (const status of [
      "UNDER_REVIEW",
      "APPROVED",
      "REJECTED",
      "CANCELLED",
    ]) {
      await claim(item, status, 3, "CRACK_BROKEN_PANEL", {
        type: status === "APPROVED" ? "CREDIT" : "PHYSICAL_REPLACEMENT",
      });
    }
    await claim(item, "SUBMITTED", 50);
    const [s, t, p, d] = await Promise.all([
      summary.execute(filters),
      trend.execute(filters),
      top.execute(filters),
      details.execute(filters),
    ]);
    expect(s.totalComplaints).toBe(4);
    expect(s.statusCounts).toEqual({
      underReview: 1,
      approved: 1,
      rejected: 1,
      cancelled: 1,
    });
    expect(
      s.reasonDistribution.find(
        (row) => row.reasonCode === "CRACK_BROKEN_PANEL",
      ),
    ).toMatchObject({ count: 4, percentage: 100 });
    expect(t.reduce((sum, row) => sum + row.complaintsReceived, 0)).toBe(4);
    expect(t.reduce((sum, row) => sum + row.approvedReplacementClaims, 0)).toBe(
      1,
    );
    expect(p[0]).toMatchObject({
      totalQuantity: 12,
      complaintCount: 4,
      ItemId: f.panelItem.id,
      uom: "PCS",
    });
    expect(d.count).toBe(4);
    expect(
      d.records.every((row) => row.status !== ("SUBMITTED" as string)),
    ).toBe(true);
    expect(d.records.every((row) => row.quantity === 3)).toBe(true);
  });

  it("includes exact local-start and excludes next-midnight across SG/MY/ID", async () => {
    const { item } = await order();
    for (const timestamp of [
      "2026-09-30T15:59:59Z",
      "2026-09-30T16:00:00Z",
      "2026-09-30T17:00:00Z",
      "2026-10-01T16:00:00Z",
      "2026-10-01T17:00:00Z",
    ]) {
      await claim(item, "UNDER_REVIEW", 1, "CRACK_BROKEN_PANEL", {
        createdAt: new Date(timestamp),
      });
    }
    for (const timezone of [
      "Asia/Singapore",
      "Asia/Kuala_Lumpur",
      "Asia/Jakarta",
    ]) {
      const query = { ...filters, dateTo: "2026-10-01", timezone };
      expect((await summary.execute(query)).totalComplaints).toBe(2);
      expect((await details.execute(query)).count).toBe(2);
      expect((await trend.execute(query))[0].complaintsReceived).toBe(2);
      expect((await top.execute(query))[0].complaintCount).toBe(2);
    }
  });

  it("returns zero/empty responses for no matching complaints", async () => {
    const s = await summary.execute(filters);
    expect(s.totalComplaints).toBe(0);
    expect(s.reasonDistribution).toHaveLength(5);
    expect(
      s.reasonDistribution.every(
        (row) => row.count === 0 && row.percentage === 0,
      ),
    ).toBe(true);
    expect(await top.execute(filters)).toEqual([]);
    expect(await details.execute(filters)).toEqual({
      count: 0,
      records: [],
      page: 1,
      pageSize: 10,
      pageNum: 0,
    });
    expect(
      (await trend.execute(filters)).every(
        (row) => row.complaintsReceived === 0,
      ),
    ).toBe(true);
  });

  it("preserves nullable accessory UOM and applies reason only to ranking/details", async () => {
    const { item } = await order(f.accessory, { snapUnitOfMeasure: null });
    await claim(item);
    const second = await order(f.accessory, { snapUnitOfMeasure: "PC" });
    await claim(second.item, "APPROVED", 2, "NOT_STICKY");
    const query = { ...filters, category: "ACCESSORY" };
    expect((await top.execute(query))[0].uom).toBeNull();
    expect(
      (await details.execute({ ...query, reasonCode: "TOO_COARSE" })).records[0]
        .uom,
    ).toBeNull();
    expect(
      (await details.execute({ ...query, reasonCode: "NOT_STICKY" })).count,
    ).toBe(1);
    expect(
      (await summary.execute({ ...query, reasonCode: "NOT_STICKY" }))
        .totalComplaints,
    ).toBe(2);
  });
});
