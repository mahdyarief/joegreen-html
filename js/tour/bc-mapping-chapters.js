// Staging tb_bc_items and tb_item: linked Rear item and the skipped PG lintel/stiffener.
import { bcItems } from "../mock/bc-items.js";
import { products } from "../mock/products.js";
import { stagedBcPulls } from "../mock/bc-pull-responses.js";

const rearItem = "PC10040022000100F30";
const lintelItem = "PG10064076003000N00";
const mappingPath = "/master-data/product/bc-mapping";
const settingsPath = "/master-data/product-settings";
const productPath = "/master-data/product";
const logsPath = "/settings/bc-integration-logs?domain=ITEM";

// Mock only: walkthroughs start with a missing rule. `lintel` drops the PG lintel rows (panel code G2R1, prefix PG),
// which the saved mapping now covers. One save, so the chapter card appears as soon as setup ends.
async function omitMappings(api, { rear = false, lintel = false }) {
  const mapping = await api.bcMapping.get();
  if (rear) delete mapping.wireLetters.F;
  if (lintel) { delete mapping.panelCodes.G2R1; delete mapping.prefixes.PG; }
  await api.bcMapping.save(mapping);
}

export const bcMappingChapter = {
  id: "bc-mapping", no: "0.1", title: "Configure and verify a BC mapping", persona: "Admin", role: "Admin", app: "Web",
  goal: "Use a real staging item to test and restore the confirmed Rear mapping.",
  async setup({ api }) {
    // Mock only: start this walkthrough with a missing rule. The staging item and its historical link are real.
    await omitMappings(api, { rear: true });
  },
  steps: [
    { route: mappingPath, target: "bc-mapping-preview-item",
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
  id: "product-sync", no: "0.3", title: "Investigate a skipped BC item", persona: "Admin", role: "Admin", app: "Web",
  goal: "Trace a real staging skip to the setting that needs confirmation.",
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
  id: "bc-mapping-recovery", no: "0.10", title: "Fix a BC mapping and verify the sync", persona: "Admin", role: "Admin", app: "Web",
  goal: "Recover an item with a confirmed mapping and review items still skipped in Integration Logs.",
  async setup({ api }) {
    // Mock only: present the actual BC row as a new arrival in this journey's isolated copy.
    const item = bcItems.find(row => row.no === rearItem);
    const existing = products.findIndex(row => row.id === item.localStatus.productMasterId);
    if (existing >= 0) products.splice(existing, 1);
    item.localStatus = { status: "NEW", productMasterId: null, itemId: null };
    await omitMappings(api, { rear: true, lintel: true });
    stagedBcPulls.set("ITEM", { itemNos: [rearItem, lintelItem] });
  },
  steps: [
    { route: productPath, target: "product-bc-import", text: "Open Import From BC. This walkthrough starts with the Rear item awaiting import and its F mapping missing.",
      act: ["click"], done: { event: "bc:import-opened", match: { domain: "products" } } },
    { target: "bc-import-field-no", text: "Enter " + rearItem + ".",
      act: ["type", rearItem], done: { input: rearItem } },
    { target: "bc-import-search", text: "Search and look for the R2 skip on the item.",
      act: ["click"], done: { appear: "bc-import-add-mapping" } },
    { target: "bc-import-add-mapping", text: "Open Add mapping. The editor fills in the missing wire letter F.",
      act: ["click"], done: { route: mappingPath } },
    { target: "bc-mapping-value-wireLetters-F", text: "Choose Rear. The linked Product Master in the staging reference confirms that F30 uses Rear.",
      act: ["type", "REAR"], done: { event: "mapping:value-set", match: { group: "wireLetters", key: "F" } } },
    { target: "bc-mapping-save", text: "Save the mapping and return to Product.",
      act: ["click"], done: { route: productPath } },
    { target: "product-bc-sync", text: "Run Sync From BC. The sync checks the items using the saved mapping.",
      act: ["click"], done: { event: "bc:pull-finished", match: { domain: "ITEM" } } },
    { target: "product-bc-logs", text: "Open BC Integration Logs.",
      act: ["click"], done: { route: logsPath } },
    { target: "bc-log-details", text: "Open the latest item sync to review the result for each item.",
      act: ["click"], done: { event: "bc:log-opened" } },
    { target: "bc-log-item-" + rearItem, text: "The Rear item was imported as Draft. The PG item still needs its panel type confirmed and shows its own R1 skip reason." },
  ],
};
