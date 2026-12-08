// Staging tb_bc_items and tb_item: linked Rear item and the skipped PG lintel/stiffener.
import { bcItems } from "../mock/bc-items.js";
import { rearRecoveryItem, stagedBcPulls } from "../mock/bc-pull-responses.js";

const rearItem = "PC10040022000100F30";
const recoveryProduct = "PX2004004200XXXXF45";
const lintelItem = "PG10064076003000N00";
const grooveItem = "PC10040046000100N0B";
const panelTypesPath = "/master-data/product/panel-types";
const wireTypesPath = "/master-data/product/wire-types";
const productPath = "/master-data/product";
const logsPath = "/settings/bc-integration-logs?domain=ITEM";

// Mock only: stage the next Sync From BC response for the lifecycle walkthrough.
function stageBcPull(domain, response) {
  return () => {
    stagedBcPulls.set(domain, response);
    return () => { if (stagedBcPulls.get(domain) === response) stagedBcPulls.delete(domain); };
  };
}

export const bcMappingChapter = {
  id: "bc-mapping", no: "0.3", title: "Set standard item lengths", persona: "Admin", role: "Admin", app: "Web",
  goal: "Set which lengths use the Standard Prefix when generating new Item Nos.",
  next: "bc-mapping-groove-tail",
  steps: [
    { route: panelTypesPath, target: "standard-lengths", text: "Open Standard lengths (mm) in Panel Types.",
      act: ["click"], done: { event: "standard-lengths:opened" } },
    { target: "standard-length-values", text: "Add 4300 mm from the staging X1 item. Generated codes use the Standard Prefix for listed lengths and the Custom Prefix for others.",
      act: ["type", "3000, 3300, 4300, 5200, 6000"], done: { input: "3000, 3300, 4300, 5200, 6000" } },
    { target: "standard-length-save", text: "Save the standard lengths.", act: ["click"], done: { event: "standard-lengths:saved" } },
  ],
};

export const bcMappingSkipChapter = {
  id: "product-sync", no: "0.7", title: "Investigate a skipped BC item", persona: "Admin", role: "Admin", app: "Web",
  goal: "Reactivate the G2R1 panel type and verify the PG item is available for import.",
  next: "bc-mapping-recovery",
  async setup({ api }) {
    const lintel = (await api.panelTypes.list()).find(row => row.code === "G2R1");
    await api.panelTypes.update(lintel.code, { label: lintel.label, active: false });
  },
  steps: [
    { route: productPath, target: "product-bc-import", text: "Open Import From BC.",
      act: ["click"], done: { event: "bc:import-opened", match: { domain: "products" } } },
    { target: "bc-import-field-no", text: "Enter " + lintelItem + ", the staging lintel/stiffener example.",
      act: ["type", lintelItem], done: { input: lintelItem } },
    { target: "bc-import-search", text: "Search. This session starts with the G2R1 panel type inactive, so the new item is skipped.",
      act: ["click"], done: { appear: "bc-import-open-catalog" } },
    { target: "bc-import-open-catalog", text: "Open Panel Types from the skipped row to review G2R1.",
      act: ["click"], done: { route: panelTypesPath } },
    { target: "panel-type-edit-G2R1", text: "Edit G2R1 to review its status.",
      act: ["click"], done: { event: "panel-type:opened", match: { code: "G2R1" } } },
    { target: "panel-type-status", text: "Set G2R1 to Active so BC can import new PG items.",
      act: ["type", "ACTIVE"], done: { input: "ACTIVE" } },
    { target: "panel-type-save", text: "Save the active panel type.",
      act: ["click"], done: { event: "panel-type:saved", match: { code: "G2R1", active: true } } },
    { target: "nav-master-data-product", text: "Return to Product to retry the search.", act: ["click"], done: { route: productPath } },
    { target: "product-bc-import", text: "Open Import From BC again.", act: ["click"], done: { event: "bc:import-opened", match: { domain: "products" } } },
    { target: "bc-import-field-no", text: `Enter ${lintelItem} again.`, act: ["type", lintelItem], done: { input: lintelItem } },
    { target: "bc-import-search", text: "Search again. The item now shows New and can be selected for import.", act: ["click"], done: { appear: `bc-import-item-${lintelItem}-NEW` } },
    { target: "bc-import-close", text: "Close the results.", act: ["click"], done: { event: "bc:import-closed" } },
  ],
};

export const bcMappingRecoveryChapter = {
  id: "bc-mapping-recovery", no: "0.8", title: "Recover a skipped wire type and publish", persona: "Admin", role: "Admin", app: "Web",
  goal: "Open a skipped item in BC Integration Logs, reactivate Rear, re-sync and publish the Draft product.",
  next: "product-lifecycle",
  async setup({ api }) {
    // Mock only: stage an unlinked F45 arrival so recovery preserves the existing F30 stock references.
    bcItems.push(structuredClone(rearRecoveryItem));
    await api.wireTypes.update("REAR", { label: "Rear", active: false });
  },
  steps: [
    { route: productPath, target: "product-bc-sync", text: "Run Sync From BC first so the Rear item with its inactive wire type is recorded as skipped in BC Integration Logs.",
      act: ["click"], prepare: stageBcPull("ITEM", { itemNos: [rearRecoveryItem.no] }), done: { event: "bc:pull-finished", match: { domain: "ITEM" } } },
    { target: "product-bc-logs", text: "Open BC Integration Logs to inspect the skipped items.",
      act: ["click"], done: { route: logsPath } },
    { target: "bc-log-details", text: "Open the latest item sync run details.",
      act: ["click"], done: { event: "bc:log-opened" } },
    { target: "bc-log-open-catalog-" + rearRecoveryItem.no, text: "Open Wire Types from the skipped Rear F45 item.",
      act: ["click"], done: { route: wireTypesPath } },
    { target: "wire-type-edit-REAR", text: "Edit Rear.",
      act: ["click"], done: { event: "wire-type:opened", match: { code: "REAR" } } },
    { target: "wire-type-status", text: "Set Rear to Active.",
      act: ["type", "ACTIVE"], done: { input: "ACTIVE" } },
    { target: "wire-type-save", text: "Save the active Rear wire type.",
      act: ["click"], done: { event: "wire-type:saved", match: { code: "REAR", active: true } } },
    { target: "nav-master-data-product", text: "Return to Product.", act: ["click"], done: { route: productPath } },
    { target: "product-bc-sync", text: "Run Sync From BC again with Rear active.",
      act: ["click"], prepare: stageBcPull("ITEM", { itemNos: [rearRecoveryItem.no] }), done: { event: "bc:pull-finished", match: { domain: "ITEM" } } },
    { target: "product-bc-logs", text: "Open BC Integration Logs to verify the recovery.",
      act: ["click"], done: { route: logsPath } },
    { target: "bc-log-details", text: "Open the latest run details.",
      act: ["click"], done: { event: "bc:log-opened" } },
    { target: "bc-log-item-" + rearRecoveryItem.no, text: "The Rear F45 item is now imported as Draft. Click Next to publish it." },
    { target: "bc-log-close", text: "Close the run details.",
      act: ["click"], done: { event: "bc:log-closed" } },
    { target: "nav-master-data-product", text: "Return to Product to publish the Draft product master.",
      act: ["click"], done: { route: productPath } },
    { target: "product-search", text: `Search for ${recoveryProduct}.`,
      act: ["type", recoveryProduct], done: { appear: `product-edit-${recoveryProduct}` } },
    { target: `product-edit-${recoveryProduct}`, text: "Open Edit on the newly imported Draft product.",
      act: ["click"], done: { route: /^\/master-data\/product\/[^/]+\/edit$/ } },
    { target: "product-status", text: "Change Status from Draft to Published so the product can be used on projects and orders.",
      act: ["type", "PUBLISHED"], done: { input: "PUBLISHED" } },
    { target: "product-save", text: "Save to publish the product master.",
      act: ["click"], done: { route: productPath } },
  ],
};

export const productLifecycleChapter = {
  id: "product-lifecycle", no: "0.9", title: "Check product removal, failed pulls, and return", persona: "Admin", role: "Admin", app: "Web",
  goal: "Verify that a failed pull preserves status, a complete pull inactivates a missing product, and a return restores it.",
  next: "customer-sync",
  steps: [
    { route: "/master-data/product?search=PX1004002200XXXXF30", target: "product-bc-sync",
      text: "Click Sync From BC. This simulated pull fails mid-run, so PX1004002200XXXXF30 stays Published.",
      act: ["click"], prepare: stageBcPull("ITEM", { incomplete: true }), done: { event: "bc:pull-finished", match: { domain: "ITEM", status: "FAILED" } } },
    { target: "product-bc-logs", text: "Open BC Integration Logs to check the failed pull.",
      act: ["click"], done: { route: logsPath } },
    { target: "bc-log-details", text: "Open the latest run to review the failure reason.",
      act: ["click"], done: { event: "bc:log-opened" } },
    { target: "bc-log-close", text: "Close the run details.",
      act: ["click"], done: { event: "bc:log-closed" } },
    { target: "nav-master-data-product", text: "Return to Product from the sidebar.",
      act: ["click"], done: { route: productPath } },
    { target: "product-bc-sync",
      text: "Click Sync From BC. This simulated pull omits " + rearItem + ", so PX1004002200XXXXF30 becomes Inactive.",
      act: ["click"], prepare: stageBcPull("ITEM", { itemNos: [rearItem], omitItemNo: rearItem }), done: { event: "bc:pull-finished", match: { domain: "ITEM", status: "SUCCESS" } } },
    { target: "product-bc-logs", text: "Open BC Integration Logs to confirm the status change.",
      act: ["click"], done: { route: logsPath } },
    { target: "bc-log-details", text: "Open the latest run. The log records PUBLISHED → INACTIVE (missing from BC).",
      act: ["click"], done: { event: "bc:log-opened" } },
    { target: "bc-log-close", text: "Close the run details.",
      act: ["click"], done: { event: "bc:log-closed" } },
    { target: "nav-master-data-product", text: "Return to Product for the next sync.",
      act: ["click"], done: { route: productPath } },
    { target: "product-bc-sync",
      text: "Click Sync From BC. " + rearItem + " returns in BC and PX1004002200XXXXF30 goes back to Published.",
      act: ["click"], prepare: stageBcPull("ITEM", { itemNos: [rearItem] }), done: { event: "bc:pull-finished", match: { domain: "ITEM", status: "SUCCESS" } } },
    { target: "product-bc-logs", text: "Open BC Integration Logs to verify the restoration.",
      act: ["click"], done: { route: logsPath } },
    { target: "bc-log-details", text: "Open the latest run. The log records INACTIVE → PUBLISHED.",
      act: ["click"], done: { event: "bc:log-opened" } },
    { target: "bc-log-close", text: "Close the run details.",
      act: ["click"], done: { event: "bc:log-closed" } },
  ],
};

export const bcMappingGrooveTailChapter = {
  id: "bc-mapping-groove-tail", no: "0.4", title: "Review a BC groove variant", persona: "Admin", role: "Admin", app: "Web",
  goal: "Find a staging item with groove code U8004 and the fixed N0B tail.",
  next: "concrete-density",
  steps: [
    { route: productPath, target: "product-bc-import", text: "Open Import From BC.",
      act: ["click"], done: { event: "bc:import-opened", match: { domain: "products" } } },
    { target: "bc-import-field-no", text: "Enter " + grooveItem + ".",
      act: ["type", grooveItem], done: { input: grooveItem } },
    { target: "bc-import-search", text: "Search for the staging item.",
      act: ["click"], done: { appear: `bc-import-item-${grooveItem}-NEW` } },
    { target: `bc-import-item-${grooveItem}-NEW`, text: "BC identifies U8004 as four grooves. Prefix PC resolves to XS and import preserves N0B on the product code." },
    { target: "bc-import-close", text: "Close the BC results.", act: ["click"], done: { event: "bc:import-closed" } },
  ],
};
