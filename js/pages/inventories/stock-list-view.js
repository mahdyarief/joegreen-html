import { html, toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { table, loading, input, filters } from "./inventory-ui.js";
export const renderStockFilter = query => filters(html`${input(query,"search","Search Item Code")}<label class="flex items-center gap-2"><input type="checkbox" data-query="lowStockOnly" ${query.get("lowStockOnly")==="true" ? "checked" : ""}>Low Stock Only</label>`);
export async function renderStockList(target, ctx, state, { historyPath = id => `/inventories/inventory-management/${encodeURIComponent(id)}` } = {}) {
  target.innerHTML = loading();
  try { const response = await api.stock.items({ page: state.page, pageSize: state.pageSize, search: ctx.query.get("search") ?? "", lowStockOnly: ctx.query.get("lowStockOnly") === "true" }); if (!target.isConnected) return;
    const columns = [{ title: "#", render: r => (state.page-1)*state.pageSize+r._index+1 }, { title: "ITEM CODE", render: r=>r.itemCode }, { title: "ITEM NAME", render: r=>html`<strong>${r.ProductMaster.name}</strong><p class="text-xs text-muted-foreground">${r.ProductMaster.displaySpecification}</p>` }, { title: "CURRENT STOCK", render: r=>r.stockPcs }, { title: "TOTAL AREA (m²)", render: r=>r.totalAreaM2 ?? "" }]; if (auth.has("inventory.stock_movement.read")) columns.push({ title: "STOCK MOVEMENT", render:r=>html`<a href="#${historyPath(r.id)}" class="text-primary underline font-medium">See History</a>` }); target.innerHTML = table({ rows: response.data, meta: response.meta, columns, pagination: "simple", showQuickJumper: true, pageSizeOptions: response.meta.total > 50 ? [10,20,50,100] : [] });
  } catch (err) { target.innerHTML = html`<p class="text-destructive">Unable to load current stock. Refresh the list to view verified balances.</p><button class="btn" data-variant="outline" data-refresh>Refresh list</button>`; toast("error","Unable to load current stock",err.message); }
}
