import { html } from "../lib/dom.js";
import { dl } from "./inventories/inventory-ui.js";
import { master, orderData, production } from "../mock/staging-data.js";
import { yards as yardConfigs } from "../mock/yards.js";
import { bcIntegrationLogs } from "../mock/settings.js";
import { adjustments } from "../mock/adjustments.js";
import { brokenProducts } from "../mock/broken-product.js";

export const clusters = {
  "Order Management": ["Orders", "Replacement"],
  "Plan Management": ["SO Monitor", "Production Planning", "Production Plan Report"],
  "Inventory Management": ["Bundles", "Stock Correction"],
  "Master Data": ["Products", "Yards"],
  "Settings": ["BC Integration"],
};
export const categories = Object.values(clusters).flat();

const CASE_ALL = "All cases";
const cap = (rows, limit = 6) => rows.slice(0, limit);

function statusLabel(value) {
  return String(value || "—").replaceAll("_", " ");
}

function makeSample(category, caseLabel, code, status, summary, preview) {
  return { category, caseLabel, code, status: statusLabel(status), summary, preview };
}

function previewDetails(title, rows, { note = "" } = {}) {
  return html`<strong>${title}</strong>${note ? html`<p>${note}</p>` : ""}${dl(rows)}`;
}

const validationMap = new Map(production.validations || []);

function caseForPlan(plan) {
  if (plan.status === "DRAFT") {
    return (plan.sources || []).length ? "Draft aktif teralokasi" : "Draft kosong";
  }
  const utils = (plan.lanes || []).map((lane) => (lane.capacityMm ? (lane.usedMm || 0) / lane.capacityMm : 0));
  const max = utils.length ? Math.max(...utils) : 0;
  if (max >= 0.95) return "Lane penuh";
  if (max > 0 && max < 0.5) return "Alokasi parsial";
  return "Processed terkunci";
}

function reportCaseForPlan(plan) {
  if (plan.status === "DRAFT") return "Reserved (Draft)";
  const key = `${plan.id}:${plan.lanes?.[0]?.id}`;
  if (validationMap.has(`${plan.id}:${plan.lanes?.[0]?.id}`) || [...validationMap.keys()].some((k) => k.startsWith(plan.id + ":"))) {
    return "Validated";
  }
  const hasStock = (plan.bundles || []).some((bundle) => bundle.status === "IN_STOCK");
  if (hasStock) return "On Checking";
  return "Used (Processed)";
}



function storeSamples(category, samples) {

  return samples;
}

function samplesFor(category) {


  if (category === "Production Planning") {
    const samples = production.plannings.map((plan) => {
      const caseLabel = caseForPlan(plan);
      const lanes = (plan.lanes || []).map((l) => l.laneCode).join(", ") || "No lane allocated";
      return makeSample(category, caseLabel, plan.code, plan.status, `${plan.productionDueDate} · ${plan.shift === "NIGHT" ? "Night" : "Day"} · ${plan.yardCode} · ${lanes} · ${plan.bundles.length} bundles`, () =>
        previewDetails(plan.code, [
          ["STATUS", statusLabel(plan.status)],
          ["DATE", plan.productionDueDate],
          ["SHIFT", plan.shift === "NIGHT" ? "Night" : "Day"],
          ["YARD", `${plan.yardCode} - ${plan.yardName}`],
          ["LANES", lanes],
          ["SOURCES", (plan.sources || []).length],
          ["BUNDLES", (plan.bundles || []).length],
          ["CONCRETE", `${Number(plan.concreteVolumeM3 || 0).toFixed(2)} m³`],
          ["NOTE", caseLabel === "Draft aktif teralokasi" ? "Draft reserved allocation. Not Processed." : caseLabel === "Processed terkunci" ? "Processed plan is locked." : "—"],
        ], { note: "Read-only local preview. No data is changed." })
      );
    });
    // Gap case: no real "Draft kosong" in staging; show a safe local simulation derived from the draft shape.
    if (!samples.some((s) => s.caseLabel === "Draft kosong")) {
      samples.unshift(makeSample(category, "Draft kosong", "SIM-DRAFT-KOSONG", "DRAFT (SIMULATED)", "Local simulation: draft with no sources and no lane allocation.", () =>
        previewDetails("Draft kosong (simulation)", [
          ["STATUS", "DRAFT (simulated)"],
          ["SOURCES", 0],
          ["LANES", "No lane allocated"],
          ["BUNDLES", 0],
          ["CAPACITY", "0 (no reservation used)"],
        ], { note: "No staging draft is empty. This is a local simulation only; no data is changed." })
      ));
    }
    return storeSamples(category, samples);
  }

  if (category === "Production Plan Report") {
    const samples = production.plannings.map((plan) =>
      makeSample(category, reportCaseForPlan(plan), plan.code, plan.status, `${plan.productionDueDate} · ${plan.shift === "NIGHT" ? "Night" : "Day"} · ${plan.yardCode} · ${plan.bundles.length} bundles`, () =>
        previewDetails(plan.code, [
          ["HEADER STATUS", statusLabel(plan.status)],
          ["VALIDATION", reportCaseForPlan(plan)],
          ["DATE", plan.productionDueDate],
          ["SHIFT", plan.shift === "NIGHT" ? "Night" : "Day"],
          ["YARD", `${plan.yardCode} - ${plan.yardName}`],
          ["BUNDLES", plan.bundles.length],
          ["IN STOCK", (plan.bundles || []).filter((b) => b.status === "IN_STOCK").length],
          ["INVALID", (plan.bundles || []).filter((b) => b.status === "INVALID").length],
        ])
      )
    );
    return storeSamples(category, samples);
  }

  if (category === "SO Monitor") {
    const byCase = { "Not Planned": [], Partial: [], Full: [] };
    for (const so of orderData.salesOrders || []) {
      for (const line of so.lines || []) {
        const ordered = Number(line.quantity || 0);
        const planned = Number(line.qtyProductionPlanned || 0);
        const remaining = Number(line.qtyRemainingToPlan || 0);
        let caseLabel = "Full";
        if (remaining >= ordered && planned === 0) caseLabel = "Not Planned";
        else if (remaining > 0) caseLabel = "Partial";
        if (!byCase[caseLabel].some((item) => item.so.id === so.id)) {
          byCase[caseLabel].push({ so, line, caseLabel });
        }
      }
    }
    const samples = [];
    for (const caseLabel of ["Not Planned", "Partial", "Full"]) {
      for (const item of cap(byCase[caseLabel], 5)) {
        const so = item.so;
        const line = item.line;
        samples.push(
          makeSample(category, caseLabel, so.orderCode, so.status, `${so.Project?.code || "—"} · ${line.itemCode} · ordered ${line.quantity} · planned ${line.qtyProductionPlanned || 0} · remaining ${line.qtyRemainingToPlan || 0}`, () =>
            previewDetails(so.orderCode, [
              ["SO NUMBER", so.orderCode],
              ["PROJECT", so.Project?.code || "—"],
              ["ITEM", line.itemCode],
              ["ORDERED", line.quantity],
              ["PROCESSED", line.qtyProductionPlanned || 0],
              ["REMAINING", line.qtyRemainingToPlan || 0],
              ["STATUS", caseLabel],
            ])
          )
        );
      }
    }
    if (!samples.length) {
      samples.push(makeSample(category, "No staging example", "—", "—", "No SO lines matched the required states.", () => previewDetails("SO Monitor", [["STATUS", "No staging example"]]) ));
    }
    return storeSamples(category, samples);
  }

  if (category === "Orders") {
    const statusMap = {
      order_sent: "Sent",
      order_confirmed: "Confirmed",
      order_rejected_by_admin: "Rejected",
      order_cancelled: "Cancelled",
    };
    const grouped = {};
    for (const order of orderData.orders || []) {
      const label = statusMap[order.status];
      if (!label) continue;
      grouped[label] = grouped[label] || [];
      grouped[label].push(order);
    }
    const samples = [];
    for (const label of ["Sent", "Confirmed", "Rejected", "Cancelled"]) {
      for (const order of cap(grouped[label] || [], 4)) {
        samples.push(
          makeSample(category, label, order.orderCode, order.status, `${order.Project?.code || "—"} · ${order.fulfillmentMethod || "DELIVERY"} · ${order.Items?.length || 0} lines · ${order.bcSalesOrderNo || "—"}`, () =>
            previewDetails(order.orderCode, [
              ["STATUS", statusLabel(order.status)],
              ["PROJECT", order.Project?.code || "—"],
              ["FULFILLMENT", order.fulfillmentMethod || "DELIVERY"],
              ["DELIVERY START", order.deliveryStartDate || "—"],
              ["PO", order.customerPoNumber || "—"],
              ["BC SO", order.bcSalesOrderNo || "—"],
              ["LINES", order.Items?.length || 0],
            ])
          )
        );
      }
    }
    return storeSamples(category, samples);
  }

  if (category === "Replacement") {
    const samples = (orderData.replacementClaims || []).map((claim) => {
      const order = (orderData.orders || []).find((o) => o.id === claim.OrderId);
      return makeSample(category, statusLabel(claim.status), claim.code || claim.id, claim.status, `${order?.orderCode || "—"} · ${claim.type} · ${claim.items?.length || 0} lines`, () =>
        previewDetails(claim.code || claim.id, [
          ["STATUS", statusLabel(claim.status)],
          ["ORDER", order?.orderCode || "—"],
          ["TYPE", claim.type],
          ["CREATED", claim.createdAt],
          ["REVIEWED", claim.reviewedAt || "—"],
          ["REJECT REASON", claim.rejectReason || "—"],
          ["ITEMS", claim.items?.length || 0],
        ])
      );
    });
    return storeSamples(category, samples);
  }

  if (category === "Bundles") {
    const grouped = {};
    for (const bundle of production.bundles || []) {
      const label = statusLabel(bundle.status);
      grouped[label] = grouped[label] || [];
      grouped[label].push(bundle);
    }
    const samples = [];
    for (const label of ["QR GENERATED", "IN STOCK", "INVALID"]) {
      for (const bundle of cap(grouped[label] || [], 4)) {
        samples.push(
          makeSample(category, label, bundle.bundleCode, bundle.status, `${bundle.ProductionPlanning?.code || "—"} · ${bundle.Lane?.laneCode || "—"} · ${bundle.piecesCount} pcs`, () =>
            previewDetails(bundle.bundleCode, [
              ["STATUS", statusLabel(bundle.status)],
              ["PLAN", bundle.ProductionPlanning?.code || "—"],
              ["LANE", bundle.Lane?.laneCode || "—"],
              ["ITEM", bundle.Item?.itemCode || "—"],
              ["PIECES", bundle.piecesCount],
              ["BC PO", bundle.bcProdOrderNo || "—"],
              ["STOCKED IN", bundle.hasBeenStockedIn ? "Yes" : "No"],
            ])
          )
        );
      }
    }
    // Simulated cases without staging records.
    samples.push(
      makeSample(category, "Stock Out", "SIM-STOCK-OUT", "SIMULATED", "Local simulation only: scan an in-stock bundle out. No staging bundle has STOCK_OUT status.", () =>
        previewDetails("Stock Out (simulation)", [
          ["STATUS", "SIMULATED"],
          ["NOTE", "No staging bundle uses STOCK_OUT. This preview is local only and does not change data."],
        ])
      ),
      makeSample(category, "Shortage", "SIM-SHORTAGE", "SIMULATED", "Local simulation only: packed count below planned count.", () =>
        previewDetails("Shortage (simulation)", [
          ["STATUS", "SIMULATED"],
          ["NOTE", "No staging bundle records a shortage. This preview is local only and does not change data."],
        ])
      ),
      makeSample(category, "Excess", "SIM-EXCESS", "SIMULATED", "Local simulation only: packed count above planned count.", () =>
        previewDetails("Excess (simulation)", [
          ["STATUS", "SIMULATED"],
          ["NOTE", "No staging bundle records an excess. This preview is local only and does not change data."],
        ])
      )
    );
    return storeSamples(category, samples);
  }

  if (category === "Stock Correction") {
    const samples = [
      makeSample(category, "Recut", "SIM-RE CUT", "SIMULATED", "No staging adjustment records. Local simulation of a recut result.", () =>
        previewDetails("Recut (simulation)", [
          ["STATUS", "SIMULATED"],
          ["NOTE", "js/mock/adjustments.js has no records. This preview is local only and does not change data."],
        ])
      ),
      makeSample(category, "Repack", "SIM-REPACK", "SIMULATED", "No staging adjustment records. Local simulation of a repack result.", () =>
        previewDetails("Repack (simulation)", [
          ["STATUS", "SIMULATED"],
          ["NOTE", "js/mock/adjustments.js has no records. This preview is local only and does not change data."],
        ])
      ),
      makeSample(category, "Broken Product", "SIM-BROKEN", "SIMULATED", "No staging broken-product records. Local simulation of a broken-product deduction.", () =>
        previewDetails("Broken Product (simulation)", [
          ["STATUS", "SIMULATED"],
          ["NOTE", "js/mock/broken-product.js has no records. This preview is local only and does not change data."],
        ])
      ),
    ];
    // Keep real adjustment records if any are added later.
    for (const adjustment of adjustments || []) {
      samples.unshift(makeSample(category, "Repack", adjustment.id || adjustment.code, adjustment.status || "SUBMITTED", "Staging adjustment record.", () =>
        previewDetails(adjustment.id || adjustment.code, [["STATUS", statusLabel(adjustment.status)]])
      ));
    }
    for (const broken of brokenProducts || []) {
      samples.unshift(makeSample(category, "Broken Product", broken.id || broken.code, broken.status || "SUBMITTED", "Staging broken-product record.", () =>
        previewDetails(broken.id || broken.code, [["STATUS", statusLabel(broken.status)]])
      ));
    }
    return storeSamples(category, samples);
  }

  if (category === "BC Integration") {
    const samples = [];
    const failed = (bcIntegrationLogs || []).filter((log) => log.status === "PARTIAL_SUCCESS").slice(0, 4);
    for (const log of failed) {
      samples.push(
        makeSample(category, "sync failed", log.id, log.status, `${log.domainLabel || log.domain} · ${log.activityLabel || log.action} · failed ${log.failedCount || 0}`, () =>
          previewDetails(`BC log ${log.id}`, [
            ["STATUS", statusLabel(log.status)],
            ["DIRECTION", log.directionLabel || log.direction],
            ["DOMAIN", log.domainLabel || log.domain],
            ["ACTION", log.actionLabel || log.action],
            ["STARTED", log.startedAt],
            ["FAILED", log.failedCount || 0],
            ["RETRYABLE", log.retryable ? "Yes" : "No"],
          ])
        )
      );
    }
    const processing = (bcIntegrationLogs || []).filter((log) => log.status === "PROCESSING").slice(0, 2);
    for (const log of processing) {
      samples.push(
        makeSample(category, "retry", log.id, log.status, `${log.domainLabel || log.domain} · retry simulation`, () =>
          previewDetails(log.id, [["STATUS", "PROCESSING"], ["RETRY", "Local simulation only"]]))
      );
    }
    samples.push(
      makeSample(category, "Unavailable", "SIM-BC-UNAVAILABLE", "SIMULATED", "Local simulation: BC unavailable.", () =>
        previewDetails("BC Unavailable (simulation)", [
          ["STATUS", "SIMULATED"],
          ["NOTE", "No staging log is marked unavailable. This preview is local only and does not contact BC."],
        ])
      )
    );
    if (!samples.length) {
      samples.push(makeSample(category, "No staging example", "—", "—", "No BC integration logs matched.", () => previewDetails("BC Integration", [["STATUS", "No staging example"]]) ));
    }
    return storeSamples(category, samples);
  }

  if (category === "Yards") {
    const source = yardConfigs.length ? yardConfigs : master.yards || [];
    const samples = source.map((yard) =>
      makeSample(category, "Yard dan konfigurasi lane", yard.code || yard.id, yard.status || "ACTIVE", `${yard.name || "—"} · ${yard.lanes?.length || 0} lanes · ${yard.status || "ACTIVE"}`, () =>
        previewDetails(yard.code || yard.id, [
          ["CODE", yard.code || "—"],
          ["NAME", yard.name || "—"],
          ["STATUS", statusLabel(yard.status || "ACTIVE")],
          ["LANES", yard.lanes?.length || 0],
          ["CAPACITY", yard.lanes?.map((lane) => `${lane.no}: ${lane.capacityMeters ?? "unset"}`).join(", ") || "—"],
        ])
      )
    );
    return storeSamples(category, samples);
  }

  if (category === "Products") {
    const samples = cap(master.products || [], 10).map((product) =>
      makeSample(category, "variasi produk dan dimensi", product.code, product.status, `${product.name} · ${product.displaySpecification || product.category} · ${product.widthMm}x${product.thicknessMm}mm`, () =>
        previewDetails(product.code, [
          ["CODE", product.code],
          ["NAME", product.name],
          ["STATUS", statusLabel(product.status)],
          ["CATEGORY", product.category],
          ["WIDTH", `${product.widthMm} mm`],
          ["THICKNESS", `${product.thicknessMm} mm`],
          ["DIAMETER", `${product.diameterMm} mm`],
          ["LENGTH", `${product.minLengthMm}-${product.maxLengthMm} mm`],
        ])
      )
    );
    return storeSamples(category, samples);
  }

  return storeSamples(category, []);
}

export function casesFor(category) {
  const samples = samplesFor(category || categories[0]);
  const labels = [CASE_ALL, ...new Set(samples.map((sample) => sample.caseLabel))];
  return labels;
}

export function sampleTable(category, caseFilter, search) {
  const selectedCategory = categories.includes(category) ? category : categories[0];
  const allSamples = samplesFor(selectedCategory);
  const words = String(search || "").toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = allSamples.filter((sample) => {
    if (caseFilter && caseFilter !== CASE_ALL && sample.caseLabel !== caseFilter) return false;
    if (!words.length) return true;
    return words.every((word) => [sample.code, sample.status, sample.summary, sample.caseLabel].join(" ").toLowerCase().includes(word));
  });
  const rows = filtered;

  return html`<div class="p-4 lg:px-6 min-w-0">
    <p class="mb-2 text-sm text-muted-foreground">${rows.length} of ${allSamples.length} records · ${selectedCategory}</p>
    ${rows.length ? html`<div class="table-container"><table class="table w-full">
      <thead><tr><th>CASE</th><th>CODE</th><th>STATUS</th><th>PREVIEW</th><th class="w-24"></th></tr></thead>
      <tbody>${rows.map((sample) => html`<tr>
        <td class="whitespace-normal text-xs">${sample.caseLabel}</td>
        <td class="font-medium">${sample.code}</td>
        <td>${sample.status}</td>
        <td class="whitespace-normal text-xs">${sample.summary}</td>
        <td class="text-right"><a class="btn" data-variant="outline" data-size="sm" href="${previewHref(sample)}" aria-label="Preview ${sample.code}">Preview</a></td>
      </tr>`)}</tbody>
    </table></div>` : html`<div class="empty p-6"><p>No records match the selected filters.</p><a href="#/journeys?view=samples" class="btn" data-variant="outline">Clear filters</a></div>`}
  </div>`;
}

function destination({category, code, caseLabel}) {
  const detail = (base, id) => id == null ? base : base + "/" + encodeURIComponent(id);
  const lookup = (rows, key) => rows.find(row => String(row[key]) === String(code));
  switch (category) {
    case "Orders": return detail("/orders/order-list-and-tracking", lookup(orderData.orders,"orderCode")?.id);
    case "Replacement": {
      const claim = orderData.replacementClaims.find(c => (c.code || c.id) === code);
      const order = orderData.orders.find(o => o.id === claim?.OrderId);
      return "/orders/order-replacement?search=" + encodeURIComponent(order?.orderCode || "");
    }
    case "SO Monitor": return detail("/inventories/sales-order-planning-monitor", lookup(orderData.salesOrders,"orderCode")?.id);
    case "Production Planning":
    case "Production Plan Report":
      return detail(category === "Production Planning" ? "/inventories/production-planning" : "/inventories/production-plan-report", lookup(production.plannings,"code")?.id);
    case "Bundles": return detail("/inventories/inventory-management", lookup(production.bundles,"bundleCode")?.Item?.id);
    case "Stock Correction": return caseLabel === "Broken Product" ? "/inventories/broken-product" : detail("/inventories/adjustment", lookup(adjustments,"id")?.id);
    case "Products": return detail("/master-data/product", lookup(master.products,"code")?.id);
    case "Yards": return detail("/master-data/yard-configuration", (yardConfigs.length ? yardConfigs : master.yards).find(y => (y.code || y.id) === code)?.id);
    case "BC Integration": return "/settings/bc-integration-logs";
  }
}

function previewHref(sample) {
  const url = new URL(destination(sample), "https://mock.invalid");
  url.searchParams.set("sample", sample.category);
  url.searchParams.set("code", sample.code);
  url.searchParams.set("case", sample.caseLabel);
  return "#" + url.pathname + url.search;
}

export function previewFor(hash) {
  const q = new URLSearchParams(hash.split("?")[1]);
  const category = q.get("sample");
  if (!categories.includes(category)) return null;
  return samplesFor(category).find(s => previewHref(s) === hash);
}
