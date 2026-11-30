import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { dataTable } from "../../components/data-table.js";
import { openGuideForm } from "./user-guide-form.js";
import { loading, queryState, ask } from "./settings-ui.js";

export default async function UserGuide(el, ctx) {
  document.title = "User Guide | JOE Green";
  const state = queryState(ctx), q = state.canonical;
  if (q.has("format") && !["pdf", "video", "both"].includes(q.get("format"))) q.delete("format");
  if ((q.get("search") ?? "").length > 150) q.set("search", q.get("search").slice(0, 150));
  if (state.normalize()) return;
  const can = action => auth.has(`settings.user_guide.${action}`), manager = can("create") || can("update") || can("delete");
  let timer, modal, rows = [], disposed = false, deleting = false;
  el.innerHTML = html`${pageTitle({ title: "User Guide", description: "Each topic can carry a PDF manual and a training video. Open, watch, or download for offline use.", action: can("create") ? html`<button class="btn h-[52px] bg-sidebar text-white hover:bg-sidebar/90" id="upload-guide">${icon("plus")}Upload Guide</button>` : "" })}<div class="flex flex-wrap gap-4 border-b bg-background p-4 py-5 lg:px-12"><div class="relative min-w-0 w-full flex-1 sm:min-w-60"><span class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground [&_svg]:size-6">${icon("search")}</span><input class="input h-14 w-full min-w-0 bg-muted/70 pl-14 pr-12 text-base" id="guide-search" aria-label="Search by guide title" placeholder="Search by guide title" maxlength="150" value="${q.get("search") ?? ""}"><button class="btn absolute right-2 top-1/2 -translate-y-1/2" data-size="icon-sm" data-variant="ghost" id="clear-guide-search" aria-label="Clear search">×</button></div><select class="select h-14 w-full bg-muted/70 text-base sm:w-[210px]" id="guide-format" aria-label="Format">${[["ALL", "All Formats"], ["pdf", "PDF"], ["video", "Video"], ["both", "PDF & Video"]].map(([value, label]) => html`<option value="${value}" ${(q.get("format") ?? "ALL") === value ? "selected" : ""}>${label}</option>`)}</select></div><div id="guides" class="min-w-0 p-4 lg:px-12">${loading()}</div>`;
  const target = el.querySelector("#guides");
  const edit = guide => { modal?.close(); modal = openGuideForm(guide, load); };
  el.querySelector("#upload-guide")?.addEventListener("click", () => edit());
  el.querySelector("#guide-search").oninput = e => { clearTimeout(timer); timer = setTimeout(() => state.set({ search: e.target.value.trim().slice(0, 150) }, { replace: true, reset: true }), 500); };
  el.querySelector("#clear-guide-search").onclick = () => { clearTimeout(timer); state.set({ search: "" }, { reset: true }); };
  el.querySelector("#guide-format").onchange = e => { clearTimeout(timer); state.set({ format: e.target.value, search: el.querySelector("#guide-search").value.trim().slice(0, 150) }, { reset: true, replace: true }); };
  const files = r => html`<div class="flex items-center justify-center gap-2">${[["PdfUpload", "PDF", "note"], ["VideoUpload", "video", "play"]].map(([key, label, symbol]) => r[key] ? html`<a class="btn ${key === "PdfUpload" ? "border-destructive/40 text-destructive" : "border-chart-4/40 text-chart-4"}" data-variant="outline" data-size="icon-sm" href="${r[key].url}" target="_blank" rel="noopener noreferrer" title="View ${label}" aria-label="View ${label}">${icon(symbol)}</a>` : can("update") ? html`<button class="btn border-dashed" data-variant="outline" data-size="icon-sm" data-edit="${r.id}" title="Add ${label}" aria-label="Add ${label}">${icon("plus")}</button>` : "")}${can("update") || can("delete") ? html`<div class="dropdown-menu"><button class="btn" data-variant="outline" data-size="icon-sm" aria-label="More user guide actions" title="More actions" aria-haspopup="menu" aria-expanded="false">${icon("moreVertical")}</button><div data-popover aria-hidden="true"><div role="menu">${can("update") ? html`<button role="menuitem" data-edit="${r.id}">${icon("pencil")}Edit guide & files</button>` : ""}${can("delete") ? html`<button role="menuitem" class="text-destructive" data-delete="${r.id}">${icon("trash")}Delete guide</button>` : ""}</div></div></div>` : ""}</div>`;
  async function load() {
    if (disposed) return;
    target.innerHTML = loading();
    try {
      const res = await api.settings.userGuides({ page: state.page, pageSize: state.pageSize, search: q.get("search") ?? "", format: q.get("format") }); if (disposed) return;
      rows = res.data;
      const columns = [
        { title: "GUIDE TITLE", className: `${manager ? "w-[44%]" : "w-[60%]"} whitespace-normal`, render: r => html`<div class="flex items-start gap-4 min-w-0"><span class="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary">${icon("book")}</span><div class="min-w-0"><strong class="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">${r.title}</strong><p class="mt-0.5 text-sm text-muted-foreground whitespace-pre-wrap break-words [overflow-wrap:anywhere]">${r.description}</p></div></div>` },
        { title: "FORMAT", className: "w-[12%]", render: r => html`<div class="flex flex-wrap gap-2">${r.PdfUpload ? html`<span class="badge border-destructive/30 bg-destructive/5 text-destructive" data-variant="outline">PDF</span>` : ""}${r.VideoUpload ? html`<span class="badge border-chart-4/30 bg-chart-4/5 text-chart-4" data-variant="outline">Video</span>` : ""}</div>` },
      ];
      if (manager) columns.push({ title: "VISIBLE TO", className: "w-[16%] whitespace-normal", render: r => r.VisibleToRoles.length ? html`<div class="flex flex-wrap gap-1">${r.VisibleToRoles.map(role => html`<span class="badge max-w-full truncate border-primary/20 bg-primary/5 text-primary" data-variant="outline" title="${role.name} (${role.roleType})">${role.name}</span>`)}</div>` : html`<span class="text-muted-foreground underline decoration-dashed" tabindex="0" title="Only users with User Guide create, edit, or delete access can see this guide.">Guide editors only ⓘ</span>` });
      columns.push({ title: "UPDATED", className: "w-[11%] text-center text-muted-foreground", render: r => (r.updatedAt ?? r.createdAt).slice(0, 10) }, { title: manager ? "ACTIONS" : "FILES", className: "w-[17%]", render: files });
      target.innerHTML = dataTable({ pagination: "simple", showQuickJumper: true, pageSizeOptions: res.meta.total > 50 ? [10, 20, 50, 100] : [], rows, meta: res.meta, columns, empty: q.get("search") || q.get("format") ? "No user guides match the current filters." : manager ? "No user guides available yet." : "No guides are available to your role yet." });
      target.querySelector("table").classList.add("min-w-[900px]", "table-fixed");
    } catch (err) {
      if (disposed) return;
      target.innerHTML = html`<div class="alert" data-variant="destructive"><h2>Unable to load user guides</h2><p>${err.message || "Please try again."}</p><button class="btn" data-variant="outline" data-reload>Try Again</button></div>`;
      toast("error", "Unable to load user guides", err.message || "Please try again.");
    }
  }
  target.onclick = async e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.page) return state.set({ page: b.dataset.page });
    if (b.hasAttribute("data-reload")) return load();
    if (b.dataset.edit && can("update")) return edit(rows.find(r => r.id === b.dataset.edit));
    if (!b.dataset.delete || !can("delete") || deleting) return;
    const row = rows.find(r => r.id === b.dataset.delete); if (!row) return;
    deleting = true;
    try {
      if (!(await ask({ title: "Delete User Guide", description: `Are you sure you want to delete “${row.title}”? This action cannot be undone.`, action: "Delete Guide" }))) return;
      await api.settings.removeUserGuide(row.id); toast("success", "Guide Deleted Successfully");
      if (rows.length === 1 && state.page > 1) state.set({ page: state.page - 1 }); else await load();
    } catch (err) { toast("error", "Unable to Delete Guide", err.message || "Please try again."); }
    finally { deleting = false; }
  };
  void load();
  return () => { disposed = true; clearTimeout(timer); modal?.close(); };
}
