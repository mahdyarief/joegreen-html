import { auth } from "../auth.js";
import { shortDeliveryReason } from "../lib/replacement-claim-quantity.js";
import { delivery, deliveryExample, setupDelivery } from "./order-to-delivery-setup.js";
import { on } from "./events.js";

const customerOrder = () => `/projects/order-history/${delivery.orderId}`;
const claimType = "PHYSICAL_REPLACEMENT";
const damagedReason = "CRACK_BROKEN_PANEL";
// Mock only: the user's sample has three damaged pieces on one of the two panel lines.
const damagedPcs = 3;
const rejectNote = "The delivery note confirms the shipment, but does not show the panel damage.";

async function demoUser(api, name) {
  const role = (await api.auth.roles()).find(role => role.name === name);
  return api.auth.demoUser(role.id);
}

// Mock only: continue from Journey 1.7, or simulate its prerequisites for standalone Start.
export async function prepareReplacement(context, { claims = false, reviewed = false } = {}) {
  const { api } = context;
  await setupDelivery("validated")(context);
  const before = auth.user, projectId = auth.activeProjectId;
  try {
    const bundle = await api.stock.lookupBundle(delivery.bundleCode);
    if (bundle.status === "IN_STOCK") {
      const result = await api.stock.submitMovement("OUT", [bundle.id], await demoUser(api, "Loading Team"));
      if (result.successCount !== 1) throw new Error("The sample bundle could not be dispatched.");
    }
    auth.save(await demoUser(api, "Admin"));
    const note = await api.replacementClaims.recordSampleDelivery(delivery.orderId, delivery.planId);
    const damaged = note.lines.find(line => line.shippedPcs > 0);
    const short = note.lines.find(line => line.shortPcs > 0);
    if (!damaged || !short) throw new Error("The sample delivery needs one shipped line and one short line.");
    Object.assign(delivery, { damagedItemId: damaged.OrderItemId, shortItemId: short.OrderItemId, shortPcs: short.shortPcs });

    if (claims && (!delivery.damagedClaimId || !delivery.shortClaimId)) {
      auth.save(await demoUser(api, "Customer Creator"), deliveryExample.projectId);
      for (const [key, line, reasonCode, claimQty] of [
        ["damagedClaimId", damaged, damagedReason, damagedPcs], ["shortClaimId", short, shortDeliveryReason, short.shortPcs],
      ]) {
        delivery[key] ??= (await api.replacementClaims.create({ OrderId: delivery.orderId, type: claimType,
          items: [{ OrderItemId: line.OrderItemId, claimQty, reasonCode, useDeliveryNote: true }] })).id;
      }
    }
    if (claims) {
      auth.save(await demoUser(api, "Admin"));
      const [damagedClaim, shortClaim] = await Promise.all([
        api.replacementClaims.get(delivery.damagedClaimId), api.replacementClaims.get(delivery.shortClaimId),
      ]);
      delivery.approvalItemId = shortClaim.items[0].id;
      if (reviewed) {
        if (damagedClaim.status === "SUBMITTED") await api.replacementClaims.review(damagedClaim.id, { action: "reject", note: rejectNote });
        if (shortClaim.status === "SUBMITTED") await api.replacementClaims.review(shortClaim.id, { action: "approve", items: [{ id: delivery.approvalItemId, approvedQty: short.shortPcs }] });
      }
    }
  } finally { auth.save(before, projectId); }
}

const click = (target, text, done) => ({ target, text, act: ["click"], done });
const appear = target => ({ appear: target });
const event = (name, match) => ({ event: name, match });
const saveProgress = () => delivery;

function submitChapter(short) {
  const claimKey = short ? "shortClaimId" : "damagedClaimId";
  const itemKey = short ? "shortItemId" : "damagedItemId";
  const reason = short ? shortDeliveryReason : damagedReason;
  return {
    id: short ? "replacement-short-delivery" : "replacement-damaged-panel", no: short ? "1.29" : "1.28",
    title: short ? "Claim the missing panels from a short delivery" : "Submit a claim for damaged delivered panels",
    persona: "Customer", role: "Customer Creator", app: "Web",
    goal: "Submit a Physical Replacement claim on the same Sales Order used for Stock Out.",
    setup: prepareReplacement, start: customerOrder, handoff: saveProgress,
    next: short ? "replacement-review" : "replacement-short-delivery",
    steps: [
      click("order-submit-replacement", "Open Submit Replacement Claim from the order that was dispatched.", appear("replacement-type")),
      click("replacement-type", "Open the Replacement Type list.", appear(`replacement-type-${claimType}`)),
      click(`replacement-type-${claimType}`, "Select Physical Replacement.", event("replacement:type", { type: claimType })),
      click("replacement-item-1", "Open the items on this order.", appear(() => `replacement-item-option-${delivery[itemKey]}`)),
      click(() => `replacement-item-option-${delivery[itemKey]}`, short ? "Select the panel length marked short on the delivery note." : "Select the panel length that was delivered.", event("replacement:item")),
      { target: "replacement-reason-1", text: short ? "Select Short Delivery and check the ordered, shipped, and short quantities above." : "Select Crack / Broken Panel as the reason.", act: ["type", reason], done: { input: reason } },
      { target: "replacement-qty-1", text: short ? "Enter the {value} pcs missing from the delivery." : "Enter the {value} damaged pieces on this line.",
        value: () => String(short ? delivery.shortPcs : damagedPcs), act: ["type"], done: { input: true } },
      { target: "replacement-proof-1", text: "Attach the sample delivery note as proof.", act: ["check"], done: { input: true } },
      { ...click("replacement-submit", "Submit the replacement claim and check it on the list.", { route: "/projects/order-replacement" }),
        prepare: () => on("replacement:created", claim => { delivery[claimKey] = claim.id; }) },
    ],
  };
}

export const replacementJourney = [submitChapter(false), submitChapter(true), {
  id: "replacement-review", no: "1.30", title: "Approve or reject replacement claims", persona: "Admin", role: "Admin", app: "Web",
  goal: "Approve the missing pieces using the delivery note and reject the damage claim with a reason.",
  setup: context => prepareReplacement(context, { claims: true }),
  start: () => `/orders/order-list-and-tracking/${delivery.orderId}`, handoff: saveProgress, next: "replacement-report",
  steps: [
    click(() => `replacement-approve-${delivery.shortClaimId}`, "Open Approve for the Short Delivery claim.", appear(() => `replacement-approve-qty-${delivery.approvalItemId}`)),
    { target: () => `replacement-approve-qty-${delivery.approvalItemId}`, text: "Approve the {value} pieces listed as short.", value: () => String(delivery.shortPcs), act: ["type"], done: { input: true } },
    click("replacement-review-submit", "Save the approval.", event("replacement:reviewed", { status: "APPROVED" })),
    click(() => `replacement-reject-${delivery.damagedClaimId}`, "Open Reject for the damage claim.", appear("replacement-reject-reason")),
    { target: "replacement-reject-reason", text: "Record why the damage claim cannot be verified.", act: ["type", rejectNote], done: { input: rejectNote } },
    click("replacement-review-submit", "Save the rejection and its reason.", event("replacement:reviewed", { status: "REJECTED" })),
  ],
}, {
  id: "replacement-report", no: "1.31", title: "Trace the replacement claims in the complaint report", persona: "Admin", role: "Admin", app: "Web",
  goal: "Find the approved shortage and rejected damage under the same order in the report.",
  setup: context => prepareReplacement(context, { claims: true, reviewed: true }), start: () => "/reports/broken-products",
  steps: [
    { target: () => `complaint-${delivery.shortClaimId}`, text: "Find the approved Short Delivery claim. The row shows the order, replacement ID, and quantity claimed." },
    { target: () => `complaint-${delivery.damagedClaimId}`, text: "Find the rejected damage claim and verify that both rows show the same Order ID." },
  ],
}];
