import { on } from "./events.js";

// Source: js/mock/stock.js, the stocked 6-piece staged plan bundle with a Sales Order allocation.
export const repackSourceCode = "PP-20261218-008-B1";
export const repackReason = "One panel cracked during handling.";
const replacementPieces = 5;
const demo = {};

export function captureRepack({ id, code, generatedBundles }) {
  Object.assign(demo, { id, code, newBundleCode: generatedBundles[0].bundleCode });
}

export const saveRepack = () => demo;
export const captureOnSave = () => on("adjustment:created", captureRepack);

const click = (target, text, done, control) => ({ target, text, act: ["click", control], done });
const enter = (value, text) => ({ target: "mobile-scan-code", text, value, act: ["type"], done: { input: true } });
const route = route => ({ route });
const appear = appear => ({ appear });
const event = (event, match) => ({ event, match });

export const repackStockInSteps = [
  click(() => `mobile-adjustment-${demo.id}`, "Open the new Repacking record.", appear("mobile-adjustment-qr")),
  click("mobile-adjustment-qr", "Expand Bundle QR Codes to see the replacement label for 5 pcs.", appear("mobile-adjustment-qr-results")),
  click("mobile-back", "Return to Adjustment after checking the new QR.", route("/adjustment")),
  click("mobile-tab-home", "Open Home to stock in the repacked bundle.", route("/home")),
  click("mobile-stock-in", "Open Stock In.", route("/stock-in")),
  enter(() => repackSourceCode, "Try the original QR {value}. It was invalidated when the repack was saved."),
  click("mobile-scan-add", "Add the original code and read the Invalid Status message.", appear("mobile-alert-0"), "button"),
  click("mobile-alert-0", "Acknowledge the rejection. The old label cannot put the six-piece bundle back in stock.", event("mobile:alert-closed", { title: "Invalid Status" })),
  enter(() => demo.newBundleCode, "Enter the replacement code {value}."),
  click("mobile-scan-add", "Add the five-piece replacement bundle.", event("scan:ok", { flow: "stock-in" }), "button"),
  click("mobile-alert-0", "Acknowledge the successful scan.", event("mobile:alert-closed", { title: "Success" })),
  click("mobile-scan-review", "Review the replacement bundle and confirm the total is 5 pcs.", route("/stock-in/review"), "button"),
  click("mobile-stock-confirm", "Confirm Stock In and check the completed receipt.", appear("mobile-receipt-done"), "button"),
  click("mobile-receipt-done", "Close the receipt. Continue to Web to trace the stock movements and the piece returned to planning.", event("stock:receipt-closed", { flow: "stock-in", success: true }), "button"),
];

async function prepareRepackAudit({ api, handoff }) {
  Object.assign(demo, handoff ?? {});
  const original = await api.stock.lookupBundle(repackSourceCode);
  if (!demo.id) {
    const roles = await api.auth.roles();
    const actor = await api.auth.demoUser(roles.find(role => role.name === "Repacking Team").id);
    captureRepack(await api.adjustments.create({ groups: [{
      ProductMasterId: original.ProductMaster.id, sourceLengthMm: original.Item.lengthMm, sourceBundleIds: [original.id],
      reason: repackReason, results: [{ lengthMm: original.Item.lengthMm, bundles: [{ qty: 1, piecesCount: replacementPieces }] }],
    }] }, actor));
    const replacement = await api.stock.lookupBundle(demo.newBundleCode);
    if ((await api.stock.submitMovement("IN", [replacement.id], actor)).successCount !== 1) {
      throw new Error("The replacement bundle could not be stocked in.");
    }
  }
  const record = await api.adjustments.get(demo.id);
  const [returned] = record.groups[0].returnedTo;
  const { records } = await api.stock.inventoryMovements({ itemId: original.Item.id, search: record.code });
  const intake = records.find(row => row.movementType === "IN" && row.refId === record.id);
  if (!returned || !intake || intake.qty !== replacementPieces) throw new Error("Complete the repack and Stock In before reviewing its audit.");
  Object.assign(demo, { orderId: returned.orderId, intakeId: intake.id });
}

export const repackAuditChapter = {
  id: "repack-review", no: "2.5", title: "Trace a repack in stock and Sales Order planning", persona: "Planner", role: "Admin", app: "Web",
  goal: "Find the same Repacking record, six pieces out, five in, and one piece returned to the original Sales Order.",
  start: () => "/inventories/adjustment", setup: prepareRepackAudit,
  steps: [
    click(() => `adjustment-view-${demo.id}`, "Open the Repacking record saved from Mobile.", appear("adjustment-stock-1"), "a"),
    click("adjustment-stock-1", "Open the stock movements for this item. The history shows the source bundle leaving and the replacement entering stock.", appear(() => `stock-adjustment-in-${demo.intakeId}`)),
    click(() => `stock-adjustment-link-${demo.intakeId}`, "Check the Repacking label, −6 and +5 pcs, and follow the reference back to the adjustment.", appear(() => `adjustment-so-${demo.orderId}`)),
    click(() => `adjustment-so-${demo.orderId}`, "Open the original Sales Order line from the adjustment.", appear("monitor-expand-all")),
    click("monitor-expand-all", "Expand the allocation and verify that one piece was returned to the Sales Order.", appear("monitor-allocation")),
    { target: "monitor-allocation", text: "The Returned to SO column shows the piece that is available for planning again." },
  ],
};
