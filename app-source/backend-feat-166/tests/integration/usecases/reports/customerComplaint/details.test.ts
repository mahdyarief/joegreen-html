import { describe, expect, it } from "vitest";
import { db, filters, useComplaintReportFixtures } from "./fixtures";
import { listCustomerComplaintDetailsUseCase as details } from "../../../../../src/usecases/reports/customerComplaint/ListCustomerComplaintDetailsUseCase";

describe("CustomerComplaint Details", () => {
  const f = useComplaintReportFixtures();
  const { order, claim } = f;

  it("keeps soft-deleted references, cancelled parents and nullable replacement codes", async () => {
    const { header, item } = await order();
    await claim(item, "CANCELLED");
    await db().Order.update(
      { status: "order_cancelled" },
      { where: { id: header.id } },
    );
    await f.softDeleteReferences();
    const result = await details.execute(filters);
    expect(result.count).toBe(1);
    expect(result.records[0]).toMatchObject({
      status: "CANCELLED",
      replacementCode: null,
      CustomerId: f.customer.id,
      ProjectId: f.project.id,
    });
    expect(result.records[0].customerCompany).toBeTruthy();
  });

  it("paginates claim items in stable non-overlapping pages of 10", async () => {
    await f.rankedPanels();
    const first = await details.execute(filters);
    const second = await details.execute({ ...filters, page: 2 });
    expect(first).toMatchObject({ count: 12, pageSize: 10, pageNum: 2 });
    expect(first.records).toHaveLength(10);
    expect(second.records).toHaveLength(2);
    expect(
      new Set([...first.records, ...second.records].map((row) => row.id)).size,
    ).toBe(12);
    expect((await details.execute({ ...filters, page: 3 })).records).toEqual(
      [],
    );
  });

  it("preserves BIGINT OrderId as a string without JavaScript precision loss", async () => {
    const { item } = await order(f.panel, {}, { id: "9007199254740993" });
    await claim(item);
    expect((await details.execute(filters)).records[0].OrderId).toBe(
      "9007199254740993",
    );
  });
});
