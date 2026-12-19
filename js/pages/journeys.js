// Prototype entry: every guided chapter in one searchable table, plus free use. Plan: docs/plan/guided-journey/README.md.
// Filters live in the URL (#/journeys?search=…&journey=…&app=…&status=…) so a filtered list can be sent to the client.
import { categories, casesFor, sampleTable, clusters } from "./journey-samples.js";
import { html } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { journeys } from "../tour/journeys.js";
import { scenarioUrl } from "../tour/tour.js";
import { pageTitle } from "../components/page-title.js";
import { filterBar, mountFilterBar } from "../components/filter-bar.js";
import { queryTools } from "./master-data/md-ui.js";
import { filterChapters } from "../tour/filter-chapters.js";
import { confirm } from "../components/confirm.js";
import { resetAllData } from "../mock/persist.js";

const row = (c) => html`<tr>
  <td class="tabular-nums">${c.no}</td>
  <td class="whitespace-normal"><p class="font-medium">${c.title}</p>${c.goal ? html`<p class="text-xs text-muted-foreground">${c.goal}</p>` : ""}</td>
  <td class="whitespace-normal">${c.persona}</td>
  <td>${c.role}</td>
  <td>${c.app}</td>
  <td class="tabular-nums">${c.steps?.length || "-"}</td>
  <td class="text-right">${c.steps?.length
    ? html`<a class="btn" data-variant="outline" data-size="sm" href="${scenarioUrl(c.id)}">${icon("play", 'class="size-4"')}Start</a>`
    : html`<span class="badge" data-variant="outline">${c.unavailable ? "No staging example" : "Planned"}</span>`}</td>
</tr>`;

// A journey with phases (Journey 0) shows one row per phase above its first chapter.
const phaseRow = (label) => html`<tr class="bg-muted/30"><td colspan="7" class="py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">${label}</td></tr>`;
const chapterRows = (chapters) => chapters.map((c, i) => html`${c.phase && c.phase !== chapters[i - 1]?.phase ? phaseRow(c.phase) : ""}${row(c)}`);

export default function JourneysPage(el, ctx) {
  document.title = "Guided journeys | JOE Green";
  const q = queryTools(ctx), get = (k) => ctx.query.get(k) ?? "";
  const samples = get("view") === "samples";
  const shown = filterChapters(journeys, { search: get("search"), journey: get("journey"), app: get("app") });
  const total = journeys.reduce((n, j) => n + j.chapters.length, 0), count = shown.reduce((n, j) => n + j.chapters.length, 0);
  const category = categories.includes(get("category")) ? get("category") : "";
  const cluster = Object.keys(clusters).find(k => clusters[k].includes(category)) || get("cluster");
  const groups = Object.entries(clusters).filter(([name]) => !Object.hasOwn(clusters, cluster) || name === cluster);
  const menus = groups.flatMap(([, names]) => names);
  const caseValue = get("case");
  el.innerHTML = html`${pageTitle({ title: "Guided journeys", description: "Explore records from the staging snapshot. Actions in a guided preview are local simulations.",
      action: html`<a href="#/auth/login" class="btn" data-variant="outline">${icon("layout", 'class="size-4"')}Free use: Web</a><a href="mobile/" class="btn" data-variant="outline">${icon("qr", 'class="size-4"')}Free use: Mobile</a><button type="button" class="btn" data-variant="outline" data-reset-data>${icon("history", 'class="size-4"')}Reset data</button>` })}
    <nav aria-label="Journey view" class="button-group px-4 pt-4 lg:px-6">
      <a class="btn" href="#/journeys" aria-current="${!samples}" data-variant="${samples ? 'outline' : 'primary'}">Scenario</a>
      <a class="btn" href="#/journeys?view=samples" aria-current="${samples}" data-variant="${samples ? 'primary' : 'outline'}">Sample Data</a>
    </nav>
    ${samples ? html`${filterBar({ search: get("search"), searchPlaceholder: "Search code, status or details",
      selects: [
        { id: "cluster", label: "Menu group", placeholder: "All menu groups", value: cluster, options: Object.keys(clusters).map(label => ({ value: label, label })) },
        { id: "category", label: "Menu", placeholder: "All menus", value: category, options: menus.map(label => ({ value: label, label })) },
        { id: "case", label: "Case", placeholder: "All cases", value: caseValue, options: [...new Set((category ? [category] : menus).flatMap(name => casesFor(name).slice(1)))].map(label => ({ value: label, label })) },
      ] })}
      <div id="sample-data">${groups.map(([name, names]) => html`<section class="border-b"><h2 class="px-4 lg:px-6 pt-5 text-lg font-semibold">${name}</h2>
        ${names.filter(n => !category || n === category).map(n => sampleTable(n, caseValue, get("search")))}</section>`)}</div>` : html`${filterBar({ search: get("search"), searchPlaceholder: "Search chapter, role or data",
      selects: [
        { id: "journey", label: "Journey", placeholder: "All journeys", value: get("journey"), options: journeys.map((j) => ({ value: String(j.no), label: `Journey ${j.no} · ${j.title}` })) },
        { id: "app", label: "App", placeholder: "All apps", value: get("app"), options: [{ value: "Web", label: "Web" }, { value: "Mobile", label: "Mobile" }] },
      ] })}
    <div class="p-4 lg:px-6 min-w-0">
      <p class="mb-2 text-sm text-muted-foreground">${count} of ${total} chapters</p>
      ${count ? html`<div class="table-container"><table class="table w-full">
        <thead><tr><th class="w-14">#</th><th>CHAPTER</th><th>PERSONA</th><th>SIGNED IN AS</th><th>APP</th><th class="w-16">STEPS</th><th class="w-28"><span class="sr-only">Start</span></th></tr></thead>
        <tbody>${shown.map((j) => html`<tr class="bg-muted/50"><th colspan="7" class="text-left">Journey ${j.no} · ${j.title} <span class="ml-2 text-xs font-normal text-muted-foreground">${j.goal}</span></th></tr>${chapterRows(j.chapters)}`)}</tbody>
      </table></div>`
      : html`<div class="empty p-10"><h2>No chapter matches</h2><p>Change the search or filters.</p><a class="btn" data-variant="outline" href="#/journeys">Clear filters</a></div>`}
    </div>`}`;
  const stopFilter = mountFilterBar(el, (patch) => {
    if ("cluster" in patch) patch.category = "";
    if ("category" in patch) patch.case = "";
    q.set(patch, true);
  }, { debounce: 300 });
  const resetBtn = el.querySelector("[data-reset-data]");
  const onReset = async () => {
    if (!await confirm({ title: "Reset prototype data?", description: "All free-use changes (orders, plans, stock, master data and mobile scan drafts) will return to the original seed.", action: "Reset data", destructive: true })) return;
    resetAllData();
    location.reload();
  };
  resetBtn?.addEventListener("click", onReset);
  return () => { stopFilter?.(); resetBtn?.removeEventListener("click", onReset); };
}
