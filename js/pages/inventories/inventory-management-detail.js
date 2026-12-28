import { html, toast } from "../../lib/dom.js";
import { auth } from "../../auth.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { statusBadge } from "../../components/status-badge.js";
import { emit } from "../../tour/events.js";
import { icon } from "../../lib/icons.js";
import { controls, table, loading } from "./inventory-ui.js";
import { renderMovementFilter } from "./movement-filter.js";
import { isUuid, isDateOnly, isStockReportTimezone, getStockReportPaginationError, typeBadge } from "./stock-logic.js";
import { openStockUndo } from "./stock-movement-actions.js";

export default async function StockDetail(el, ctx) {
  if (!auth.has("inventory.item.read")) return ctx.navigate("/403", { replace: true });
  document.title = "Stock Movement History | JOE Green";
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const date = ctx.query.get("createdAt"), search = (ctx.query.get("search") ?? "").trim();
  el.innerHTML = html`${pageTitle({ title: "Stock Management - —", backUrl: "/inventories/inventory-management",
    action: html`<div class="card px-4 py-2">Current Stock: <strong id="current-stock">—</strong></div>` })}
    ${renderMovementFilter(ctx.query)}<div id="movements" class="min-w-0 p-4 lg:px-6">${loading()}</div>`;
  const state = controls(el, ctx), target = el.querySelector("#movements");
  const error = !isUuid(ctx.params.id) ? "Invalid Item ID." : !isStockReportTimezone(timezone) ? "Display timezone is unavailable."
    : date && (!isDateOnly(date) || date < "1001-01-01" || date > "9998-12-31") ? "Enter a valid movement date."
    : search.length > 150 ? "Search must not exceed 150 characters." : getStockReportPaginationError(state.page, state.pageSize);
  if (error) {
    target.innerHTML = html`<p role="status" class="text-destructive">${error}</p>`;
    return state.cleanup;
  }

  let timer, modal;
  const formatter = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, dateStyle: "short", timeStyle: "medium" });
  const columns = [
    { title: "MOVEMENT CODE", render: row => html`${row.movementCode}${row.bundleCode ? html`<p class="text-xs">${row.bundleCode}</p>` : ""}<p class="text-xs text-muted-foreground">${formatter.format(new Date(row.createdAt))}</p>` },
    { title: "CREATED BY", render: row => row.CreatedByAccount?.fullName || "—" },
    { title: "TYPE", render: row => html`${typeBadge(row.movementType)}
      ${row.adjustment ? html`<p class="text-xs text-muted-foreground" data-tour="stock-adjustment-${row.movementType.toLowerCase()}-${row.id}">${row.adjustment.types.join(" · ")}</p>` : ""}
      ${row.undoOf ? html`<p class="text-xs text-muted-foreground">Undo of ${row.undoOf.movementCode}</p>` : ""}
      ${row.undoneBy ? html`<p class="text-xs text-muted-foreground">Undone by ${row.undoneBy.movementCode}</p>` : ""}` },
    { title: "QUANTITY", render: row => html`${row.movementType === "IN" ? "+" : "−"}${row.qty} pcs
      ${row.quantityChange ? html`<p class="text-xs text-muted-foreground">${row.quantityChange.previous} → ${row.quantityChange.actual} pcs · Returned to SO ${row.quantityChange.returnedPcs} PCS · ${row.quantityChange.reason}</p>` : ""}` },
    { title: "STOCK BEFORE → AFTER", render: row => `${row.qtyBefore} → ${row.qtyAfter}` },
    { title: "REFERENCE", render: row => html`${row.refType === "PRODUCTION_PLANNING" && auth.has("inventory.production_planning.read")
      ? html`<a class="text-primary underline" href="#/inventories/production-planning/${row.refId}">${row.refCode}</a>`
      : row.adjustment && auth.has("inventory.repacking.read") ? html`<a class="text-primary underline" data-tour="stock-adjustment-link-${row.id}" href="#/inventories/adjustment/${row.refId}">${row.adjustment.code}</a>` : row.adjustment?.code ?? row.refCode}
      <p class="text-xs text-muted-foreground">${row.refType === "PRODUCTION_PLANNING" ? "Production plan" : row.refType === "QR_BATCH" ? "QR batch" : row.refType === "ADJUSTMENT" ? "Adjustment" : row.refType}</p>
      ${row.adjustment?.reason ? html`<p class="text-xs text-muted-foreground">${row.adjustment.reason}</p>` : ""}` },
    { title: "BC OUTPUT", render: row => {
      const output = row.bcProductionEntryOutbox;
      return output ? html`<span data-tour="stock-bc-${output.status.toLowerCase()}">${statusBadge(output.status)}</span>
        <p class="text-xs text-muted-foreground">${output.bcEntryNo ?? output.lastErrorMessage ?? output.bcProdOrderNo}</p>` : "—";
    } },
    { title: "ACTIONS", render: row => html`<div class="flex flex-wrap gap-1">
      ${row.actions?.undo.canPreview ? html`<button class="btn" data-variant="outline" data-size="sm" type="button" data-undo-stock="${row.id}" data-tour="stock-undo">Undo</button>`
        : row.actions?.undo.blockedReasonMessage ? html`<span class="text-muted-foreground" role="img" tabindex="0" data-undo-blocked title="${row.actions.undo.blockedReasonMessage}" aria-label="${row.actions.undo.blockedReasonMessage}">${icon("info", 'class="size-4"')}</span>` : ""}
      ${row.bcProductionEntryOutbox?.status === "FAILED" && !row.undoneBy ? html`<button class="btn" data-variant="outline" data-size="sm" type="button" data-retry-bc="${row.id}" data-tour="stock-retry-bc">Retry BC Sync</button>` : ""}
    </div>` },
  ];

  async function load() {
    clearTimeout(timer);
    try {
      const [item, response] = await Promise.all([api.stock.item(ctx.params.id),
        api.stock.inventoryMovements({ itemId: ctx.params.id, page: state.page, pageSize: state.pageSize, search, createdAt: date, timezone })]);
      if (!target.isConnected) return;
      el.querySelector("h1").textContent = `Stock Management - ${item.ProductMaster.name}`;
      el.querySelector("#current-stock").textContent = item.stockPcs;
      target.innerHTML = html`<p class="mb-4 text-muted-foreground">${item.itemCode}</p>${table({
        rows: response.records, meta: { page: response.page, pageSize: response.pageSize, total: response.count }, columns,
      })}`;
      if (response.records.some(row => ["PENDING", "RETRY_SCHEDULED"].includes(row.bcProductionEntryOutbox?.status))) timer = setTimeout(load, 700);
    } catch (error) {
      if (!target.isConnected) return;
      target.innerHTML = html`<p role="status" class="text-destructive">${error.message || "Unable to load stock movement history."}</p>`;
    }
  }
  target.addEventListener("click", async event => {
    const undo = event.target.closest("[data-undo-stock]");
    if (undo) modal = openStockUndo(undo.dataset.undoStock, load);
    const retry = event.target.closest("[data-retry-bc]");
    if (retry) {
      retry.disabled = true;
      try {
        await api.stock.retryBcProductionEntry(retry.dataset.retryBc);
        toast("success", "BC Sync Retry Queued");
        await load();
        emit("stock:bc-retry-queued");
      } catch (error) { toast("error", "Failed to Retry BC Sync", error.message); retry.disabled = false; }
    }
  });
  await load();
  return () => { modal?.close(); clearTimeout(timer); state.cleanup(); };
}
