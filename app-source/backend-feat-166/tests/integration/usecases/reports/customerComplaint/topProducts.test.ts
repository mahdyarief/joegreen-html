import { describe, expect, it } from "vitest";
import { filters, useComplaintReportFixtures } from "./fixtures";
import { getCustomerComplaintTopProductsUseCase as top } from "../../../../../src/usecases/reports/customerComplaint/GetCustomerComplaintTopProductsUseCase";

describe("CustomerComplaint Top Products", () => {
  const f = useComplaintReportFixtures();
  const { order, claim } = f;

  it("groups matching historical unbound panel variants and keeps different lengths distinct", async () => {
    const bound = await order();
    const legacy = await order(f.panel, { ItemId: null });
    const other = await order(f.panel, {
      ItemId: null,
      lengthMm: 2000,
      itemCode: "REPORT-2000",
    });
    await claim(bound.item, "APPROVED", 5);
    await claim(legacy.item, "REJECTED", 3);
    await claim(other.item, "UNDER_REVIEW", 4);
    const products = await top.execute(filters);
    expect(products).toHaveLength(2);
    expect(products[0]).toMatchObject({
      totalQuantity: 8,
      complaintCount: 2,
      ItemId: f.panelItem.id,
    });
    expect(products[0].productKey).not.toBe(products[1].productKey);
  });

  it("isolates incomplete panel identities and preserves nullable codes", async () => {
    const a = await order(f.panel, {
      ItemId: null,
      lengthMm: null,
      itemCode: null,
    });
    const b = await order(f.panel, {
      ItemId: null,
      lengthMm: null,
      itemCode: null,
    });
    await claim(a.item);
    await claim(b.item);
    const products = await top.execute(filters);
    expect(products).toHaveLength(2);
    expect(
      products.every((row) => row.productCode === null && row.ItemId === null),
    ).toBe(true);
    expect(new Set(products.map((row) => row.productKey)).size).toBe(2);
  });

  it("ranks accessory quantities numerically per snapshot UOM without master relations", async () => {
    const bag = await order(f.accessory, {
      snapUnitOfMeasure: " BAG ",
      snapProductName: "Historical accessory",
    });
    const pc = await order(f.accessory, { snapUnitOfMeasure: "PC" });
    await claim(bag.item, "UNDER_REVIEW", 10);
    await claim(pc.item, "APPROVED", 5, "NOT_STICKY");
    await f.changeAccessoryMaster({
      name: "Changed live name",
      unitOfMeasure: "NEW",
    });
    const query = { ...filters, category: "ACCESSORY" };
    const products = await top.execute(query);
    expect(products.map((row) => [row.totalQuantity, row.uom])).toEqual([
      [10, "BAG"],
      [5, "PC"],
    ]);
    expect(products[0].productName).toBe("Historical accessory");
    expect(products.every((row) => row.ItemId === null)).toBe(true);
    expect(
      (await top.execute({ ...query, reasonCode: "NOT_STICKY" }))[0]
        .totalQuantity,
    ).toBe(5);
  });

  it("limits ranking to 10 with stable quantity/code ties", async () => {
    await f.rankedPanels();
    const products = await top.execute(filters);
    expect(products).toHaveLength(10);
    expect(products.map((row) => row.productCode)).toEqual(
      Array.from(
        { length: 10 },
        (_, i) => `REPORT-${String(i).padStart(2, "0")}`,
      ),
    );
  });
});
