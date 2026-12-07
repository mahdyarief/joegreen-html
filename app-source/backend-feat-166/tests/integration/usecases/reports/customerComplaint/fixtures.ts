import { beforeAll, beforeEach, afterEach } from "vitest";
import { v7 as uuidv7 } from "uuid";
import { cleanTablesAndReseed } from "../../../../setup";
import {
  createTestCustomer,
  createTestProject,
  createTestInternalAccount,
  createTestProjectBsoSetup,
  createTestAccessoryProduct,
} from "../../../../fixtures";
import { buildOrderItemSnapshot } from "../../../../../src/usecases/order/helpers/OrderSnapshotHelper";

export const db = () => (globalThis as any).DB_PRIMARY;
export const filters = {
  dateFrom: "2026-10-01",
  dateTo: "2026-10-09",
  timezone: "Asia/Jakarta",
  category: "PANEL",
};

// Register once inside each suite: shared reference fixtures, mutable report rows per test.
export function useComplaintReportFixtures() {
  let customer: { id: string };
  let project: { id: string };
  let account: { id: string };
  let panel: any;
  let accessory: any;
  let panelItem: { id: string };
  let orderSequence = 0;
  let accessoryBaseline: { name: string; unitOfMeasure: string | null };
  let accessoryChanged = false;
  let referencesDeleted = false;

  beforeAll(async () => {
    customer = await createTestCustomer();
    const bso = await createTestProjectBsoSetup(customer.id);
    project = await createTestProject(customer.id, {
      BcBlanketSalesOrderId: bso.bso.id,
    });
    account = await createTestInternalAccount();
    // This central fixture creates fresh UUID-backed product/item references; no lookup of leftover products.
    panel = bso.product;
    panelItem = bso.item;
    const result = await createTestAccessoryProduct({ unitOfMeasure: "BAG" });
    accessory = await db().ProductMaster.findByPk(result.id);
    accessoryBaseline = {
      name: accessory.name,
      unitOfMeasure: accessory.unitOfMeasure,
    };
  });

  beforeEach(async () => {
    await cleanTablesAndReseed(
      "tb_order_replacement_claim_item_photo",
      "tb_order_replacement_claim_item",
      "tb_order_replacement_claim",
      "tb_order_status_log",
      "tb_order_change_log",
      "tb_bc_so_staging_entry_logs",
      "tb_order_item",
      "tb_order",
    );
    orderSequence = 0;
  });

  afterEach(async () => {
    if (accessoryChanged && accessory && accessoryBaseline) {
      await db().ProductMaster.update(accessoryBaseline, {
        where: { id: accessory.id },
      });
      await accessory.reload();
      accessoryChanged = false;
    }
    if (referencesDeleted) {
      await db().Customer.restore({ where: { id: customer.id } });
      await db().Project.restore({ where: { id: project.id } });
      referencesDeleted = false;
    }
  });

  async function changeAccessoryMaster(values: {
    name: string;
    unitOfMeasure: string;
  }) {
    accessoryChanged = true;
    await db().ProductMaster.update(values, { where: { id: accessory.id } });
  }

  async function softDeleteReferences() {
    referencesDeleted = true;
    await db().Customer.destroy({ where: { id: customer.id } });
    await db().Project.destroy({ where: { id: project.id } });
  }

  async function order(
    product = panel,
    overrides: Record<string, unknown> = {},
    headerOverrides: Record<string, unknown> = {},
  ) {
    const header = await db().Order.create({
      orderCode: `PL300-${String(++orderSequence).padStart(6, "0")}`,
      ProjectId: project.id,
      CreatedByAccountId: account.id,
      fulfillmentMethod: "SELF_COLLECTION",
      status: "order_confirmed",
      totalWeightKg: 100,
      deliveryStartDate: "2026-10-01",
      deliveryEndDate: "2026-10-01",
      ...headerOverrides,
    });
    const snapshot = buildOrderItemSnapshot(product, {
      ProductMasterId: product.id,
      quantity: 100,
      displayOrder: 1,
      ...(product.category === "PANEL" ? { lengthMm: 3000 } : {}),
    });
    const item = await db().OrderItem.create({
      id: uuidv7(),
      OrderId: header.id,
      ...snapshot,
      ...(product.category === "PANEL" ? { ItemId: panelItem.id } : {}),
      ...overrides,
    });
    return { header, item };
  }

  async function claim(
    item: any,
    status = "UNDER_REVIEW",
    quantity = 3,
    reasonCode = item.category === "PANEL"
      ? "CRACK_BROKEN_PANEL"
      : "TOO_COARSE",
    options: Record<string, unknown> = {},
  ) {
    const header = await db().OrderReplacementClaim.create({
      id: uuidv7(),
      OrderId: item.OrderId,
      CreatedByAccountId: account.id,
      status,
      type: "PHYSICAL_REPLACEMENT",
      createdAt: new Date("2026-10-01T18:00:00.000Z"),
      ...options,
    });
    const row = await db().OrderReplacementClaimItem.create({
      id: uuidv7(),
      OrderReplacementClaimId: header.id,
      OrderItemId: item.id,
      claimQty: quantity,
      approvedQty: status === "APPROVED" ? 1 : 0,
      reasonCode,
      displayOrder: 1,
    });
    return { header, row };
  }

  async function rankedPanels() {
    for (let index = 0; index < 12; index++) {
      const { item } = await order(panel, {
        ItemId: null,
        lengthMm: 1000 + index * 100,
        itemCode: `REPORT-${String(index).padStart(2, "0")}`,
      });
      await claim(item, "UNDER_REVIEW", 2);
    }
  }

  return {
    order,
    claim,
    rankedPanels,
    changeAccessoryMaster,
    softDeleteReferences,
    get customer() {
      return customer;
    },
    get project() {
      return project;
    },
    get panel() {
      return panel;
    },
    get accessory() {
      return accessory;
    },
    get panelItem() {
      return panelItem;
    },
  };
}
