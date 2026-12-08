// Staging tb_bc_items and tb_item: linked Rear item and the skipped PG lintel/stiffener.
import { bcItems } from "../mock/bc-items.js";
import { products } from "../mock/products.js";
import { stagedBcPulls } from "../mock/bc-pull-responses.js";

const rearItem = "PC10040022000100F30";
const lintelItem = "PG10064076003000N00";
const grooveItem = "PC10040046000100N0B";
const mappingPath = "/master-data/product/bc-mapping";
const settingsPath = "/master-data/product-settings";
const productPath = "/master-data/product";
const logsPath = "/settings/bc-integration-logs?domain=ITEM";

// Mock only: stage the next Sync From BC response for the lifecycle walkthrough.
function stageBcPull(domain, response) {
  return () => {
    stagedBcPulls.set(domain, response);
    return () => { if (stagedBcPulls.get(domain) === response) stagedBcPulls.delete(domain); };
  };
}

// Mock only: walkthroughs start with a missing rule. `lintel` drops the PG lintel rows (panel code G2R1, prefix PG),
// `groove` drops U8004 + N0B. One save, so the chapter card appears as soon as setup ends.
async function omitMappings(api, { rear = false, lintel = false, groove = false }) {
  const mapping = await api.bcMapping.get();
  if (rear) delete mapping.wireLetters.F;
  if (lintel) { delete mapping.panelCodes.G2R1; delete mapping.prefixes.PG; }
  if (groove) { delete mapping.panelCodes.U8004; delete mapping.wireTails.N0B; }
  await api.bcMapping.save(mapping);
}

export const bcMappingChapter = {
  id: "bc-mapping", no: "0.3", title: "Configure and verify a BC mapping", persona: "Admin", role: "Admin", app: "Web",
  goal: "Use a real staging item to test and restore the confirmed Rear mapping.",
  next: "bc-mapping-groove-tail",
  async setup({ api }) {
    // Mock only: start this walkthrough with a missing rule. The staging item and its historical link are real.
    await omitMappings(api, { rear: true });
  },
  steps: [
    { route: productPath, target: "nav-master-data-product-settings", text: "Open Product Settings in the Master Data sidebar.",
      act: ["click"], done: { route: settingsPath } },
    { target: "product-setting-bc-mapping", text: "Open BC Mapping. These rules turn a BC Item No into a product.",
      act: ["click"], done: { route: mappingPath } },
    { target: "bc-mapping-preview-item",
      text: "Select " + rearItem + ". This walkthrough starts with the F rule absent so you can see the effect of adding it.",
      act: ["type", rearItem], done: { input: rearItem } },
    { target: "bc-mapping-preview-check", text: "Check the item. Rule R2 flags the missing F mapping.",
      act: ["click"], done: { event: "mapping:item-checked", match: { itemNo: rearItem, rule: "R2" } } },
    { target: "bc-mapping-add-wireLetters", text: "Add a row under Wire letter. Staging Product Master identifies this F30 item as Rear.",
      act: ["click"], done: { event: "mapping:row-added", match: { group: "wireLetters" } } },
    { target: "bc-mapping-new-wireLetters", text: "Enter F as the wire letter.",
      act: ["type", "F"], done: { event: "mapping:key-set", match: { group: "wireLetters", key: "F" } } },
    { target: "bc-mapping-value-wireLetters-F", text: "Choose Rear.",
      act: ["type", "REAR"], done: { event: "mapping:value-set", match: { group: "wireLetters", key: "F" } } },
    { target: "bc-mapping-preview-check", text: "Check the same item again to see its valid XS, Rear, 30 match.",
      act: ["click"], done: { event: "mapping:item-checked", match: { itemNo: rearItem, status: "NEW" } } },
    { target: "bc-mapping-save", text: "Save F → Rear. The next import or sync uses the saved rule.",
      act: ["click"], done: { route: settingsPath } },
  ],
};

export const bcMappingSkipChapter = {
  id: "product-sync", no: "0.7", title: "Investigate a skipped BC item", persona: "Admin", role: "Admin", app: "Web",
  goal: "Trace a real staging skip to the setting that needs confirmation.",
  next: "bc-mapping-recovery",
  async setup({ api }) {
    await omitMappings(api, { lintel: true });
  },
  steps: [
    { route: productPath, target: "product-bc-import", text: "Open Import From BC.",
      act: ["click"], done: { event: "bc:import-opened", match: { domain: "products" } } },
    { target: "bc-import-field-no", text: "Enter " + lintelItem + ", the staging lintel/stiffener example.",
      act: ["type", lintelItem], done: { input: lintelItem } },
    { target: "bc-import-search", text: "Search. The item is skipped because R1 has no mapping for its G2R1 panel code or PG prefix.",
      act: ["click"], done: { appear: "bc-import-add-mapping" } },
    { target: "bc-import-add-mapping", text: "Open Add mapping to review G2R1 and the BC item reference.",
      act: ["click"], done: { route: mappingPath } },
    { target: "bc-mapping-evidence", text: "BC calls this panel G2R1. Confirm which catalog panel type it belongs to before saving a G2R1 mapping." },
    { target: "bc-mapping-cancel", text: "Click Cancel while the panel type needs confirmation.",
      act: ["click"], done: { route: productPath } },
  ],
};

export const bcMappingRecoveryChapter = {
  id: "bc-mapping-recovery", no: "0.8", title: "Add a BC mapping from BC Integration Logs and publish", persona: "Admin", role: "Admin", app: "Web",
  goal: "Open a skipped item in BC Integration Logs, click Add mapping from the error row, save, re-sync, and publish the Draft product.",
  next: "product-lifecycle",
  async setup({ api }) {
    // Mock only: present the actual BC row as a new arrival with its F mapping missing so Sync logs the R2 skip.
    const item = bcItems.find(row => row.no === rearItem);
    const existing = products.findIndex(row => row.id === item.localStatus.productMasterId);
    if (existing >= 0) products.splice(existing, 1);
    item.localStatus = { status: "NEW", productMasterId: null, itemId: null };
    await omitMappings(api, { rear: true, lintel: true });
  },
  steps: [
    { route: productPath, target: "product-bc-sync", text: "Run Sync From BC first so the unmapped Rear item is recorded as skipped in BC Integration Logs.",
      act: ["click"], prepare: stageBcPull("ITEM", { itemNos: [rearItem, lintelItem] }), done: { event: "bc:pull-finished", match: { domain: "ITEM" } } },
    { target: "product-bc-logs", text: "Open BC Integration Logs to inspect the skipped items.",
      act: ["click"], done: { route: logsPath } },
    { target: "bc-log-details", text: "Open the latest item sync run details.",
      act: ["click"], done: { event: "bc:log-opened" } },
    { target: "bc-log-add-mapping-" + rearItem, text: "Click Add mapping next to " + rearItem + " directly from the skipped log row.",
      act: ["click"], done: { route: mappingPath } },
    { target: "bc-mapping-value-wireLetters-F", text: "Choose Rear for wire letter F.",
      act: ["type", "REAR"], done: { event: "mapping:value-set", match: { group: "wireLetters", key: "F" } } },
    { target: "bc-mapping-save", text: "Save the mapping and return to Product.",
      act: ["click"], done: { route: productPath } },
    { target: "product-bc-sync", text: "Run Sync From BC again using the newly saved mapping.",
      act: ["click"], prepare: stageBcPull("ITEM", { itemNos: [rearItem, lintelItem] }), done: { event: "bc:pull-finished", match: { domain: "ITEM" } } },
    { target: "product-bc-logs", text: "Open BC Integration Logs to verify the recovery.",
      act: ["click"], done: { route: logsPath } },
    { target: "bc-log-details", text: "Open the latest run details.",
      act: ["click"], done: { event: "bc:log-opened" } },
    { target: "bc-log-item-" + rearItem, text: "The Rear item is now imported as Draft (while PG still shows its R1 skip). Click Next to publish it." },
    { target: "bc-log-close", text: "Close the run details.",
      act: ["click"], done: { event: "bc:log-closed" } },
    { target: "nav-master-data-product", text: "Return to Product to publish the Draft product master.",
      act: ["click"], done: { route: productPath } },
    { target: "product-search", text: "Search for PX1004002200XXXXF30.",
      act: ["type", "PX1004002200XXXXF30"], done: { appear: "product-edit-PX1004002200XXXXF30" } },
    { target: "product-edit-PX1004002200XXXXF30", text: "Open Edit on the newly imported Draft product.",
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
  id: "bc-mapping-groove-tail", no: "0.4", title: "Map a BC panel code and literal tail", persona: "Admin", role: "Admin", app: "Web",
  goal: "Configure a BC panel code groove count (R1a) and literal tail (R2) using a staging 4 Groove Hollow item.",
  next: "concrete-density",
  async setup({ api }) {
    // Mock only: omit U8004 and N0B in this chapter's isolated session so Admin maps both rules.
    await omitMappings(api, { groove: true });
  },
  steps: [
    { route: productPath, target: "nav-master-data-product-settings", text: "Open Product Settings in the Master Data sidebar.",
      act: ["click"], done: { route: settingsPath } },
    { target: "product-setting-bc-mapping", text: "Open BC Mapping.",
      act: ["click"], done: { route: mappingPath } },
    { target: "bc-mapping-preview-item", text: "Select " + grooveItem + ", a staging 4 Groove Hollow item.",
      act: ["type", grooveItem], done: { input: grooveItem } },
    { target: "bc-mapping-preview-check", text: "Check the item. Rule R2 flags the unmapped N0B literal tail.",
      act: ["click"], done: { event: "mapping:item-checked", match: { itemNo: grooveItem, rule: "R2" } } },
    { target: "bc-mapping-add-panelCodes", text: "Add a row under BC panel code (R1a) to record its groove count.",
      act: ["click"], done: { event: "mapping:row-added", match: { group: "panelCodes" } } },
    { target: "bc-mapping-new-panelCodes", text: "Enter U8004, the BC panel code.",
      act: ["type", "U8004"], done: { event: "mapping:key-set", match: { group: "panelCodes", key: "U8004" } } },
    { target: "bc-mapping-field-panelCodes-grooveCount-U8004", text: "Leave Panel Type blank (From prefix = XS) and enter 4 for Groove.",
      act: ["type", "4"], done: { input: "4" } },
    { target: "bc-mapping-add-wireTails", text: "Add a row under Literal tail (R2) for N0B.",
      act: ["click"], done: { event: "mapping:row-added", match: { group: "wireTails" } } },
    { target: "bc-mapping-new-wireTails", text: "Enter N0B.",
      act: ["type", "N0B"], done: { event: "mapping:key-set", match: { group: "wireTails", key: "N0B" } } },
    { target: "bc-mapping-value-wireTails-N0B", text: "Choose Non Wire (wire code stays None).",
      act: ["type", "NON_WIRE"], done: { event: "mapping:value-set", match: { group: "wireTails", key: "N0B" } } },
    { target: "bc-mapping-preview-check", text: "Check the item again to confirm it resolves to XS and Non Wire while keeping …N0B.",
      act: ["click"], done: { event: "mapping:item-checked", match: { itemNo: grooveItem, status: "NEW" } } },
    { target: "bc-mapping-save", text: "Save the R1a and R2 rules.",
      act: ["click"], done: { route: settingsPath } },
  ],
};
