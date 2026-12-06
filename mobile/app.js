// Scanner app mock: hash router + phone shell (stack header or bottom tabs), like the Expo Router layout in
// inventory-scanner/app. Open /mobile/ ; routes are #/home, #/stock-in, #/planning/:id, ...
import { html, icon, frame, toast } from "./ui.js";
import { session, rebuildMobileData } from "./data.js";
import { restoreState, onQuotaError } from "../js/mock/persist.js";
import { bootScenario, startChapter } from "../js/tour/tour.js";

onQuotaError((msg) => toast("error", msg));
if (restoreState()) rebuildMobileData();

const screens = {
  login: () => import("./screens/login.js"),
  home: () => import("./screens/home.js"),
  scanner: () => import("./screens/scanner.js"),
  review: () => import("./screens/review.js"),
  planning: () => import("./screens/planning.js"),
  batch: () => import("./screens/batch.js"),
  createPlan: () => import("./screens/create-plan.js"),
  adjustments: () => import("./screens/adjustments.js"),
  adjustmentCreate: () => import("./screens/adjustment-create.js"),
  adjustmentDetail: () => import("./screens/adjustment-detail.js"),
  profile: () => import("./screens/profile.js"),
};
const routes = [
  ["/login", "login", { auth: false }],
  ["/home", "home"], ["/planning", "planning"], ["/adjustment", "adjustments"], ["/profile", "profile"],
  ["/stock-in", "scanner", { flow: "stock-in" }], ["/stock-in/review", "review", { flow: "stock-in" }],
  ["/stock-out", "scanner", { flow: "stock-out" }], ["/stock-out/review", "review", { flow: "stock-out" }],
  ["/planning/new", "createPlan"], ["/planning/:id", "batch"],
  ["/adjustment/scan", "scanner", { flow: "adjustment" }], ["/adjustment/create", "adjustmentCreate"], ["/adjustment/:id", "adjustmentDetail"],
];

// (tabs)/_layout.tsx: Home always, Planning needs qr_batch.read, Adjustment needs repacking.read, Profile always.
const TABS = [
  { path: "/home", label: "Home", icon: "home", iconOff: "home-outline" },
  { path: "/planning", label: "Planning", icon: "qr-code", iconOff: "qr-code-outline", perm: "inventory.qr_batch.read" },
  { path: "/adjustment", label: "Adjustment", icon: "cut", iconOff: "cut-outline", perm: "inventory.repacking.read" },
  { path: "/profile", label: "Profile", icon: "person", iconOff: "person-outline" },
];

// Scanned lists persist per flow (MMKV in the app, localStorage here).
export const drafts = {
  get: flow => { try { return JSON.parse(localStorage.getItem(`jg-mobile-draft-${flow}`)) ?? []; } catch { return []; } },
  set: (flow, list) => localStorage.setItem(`jg-mobile-draft-${flow}`, JSON.stringify(list)),
  clear: flow => localStorage.removeItem(`jg-mobile-draft-${flow}`),
};

export const go = (path, { replace = false } = {}) => replace ? location.replace(`#${path}`) : (location.hash = path);
let current = { cleanup: null, guard: null }, token = 0, skipGuard = false;

function match(path) {
  const parts = path.split("/").filter(Boolean);
  for (const [pattern, screen, opts = {}] of routes) {
    const segs = pattern.split("/").filter(Boolean), params = {};
    if (segs.length === parts.length && segs.every((s, i) => s.startsWith(":") ? (params[s.slice(1)] = decodeURIComponent(parts[i]), true) : s === parts[i])) return { screen, opts, params };
  }
  return null;
}

async function render() {
  const my = ++token;
  const [path = "/", search = ""] = location.hash.slice(1).split("?");
  // Mock only: the web login's role switcher opens #/login?role=<id>; sign in as that role's demo user.
  const roleId = path === "/login" && new URLSearchParams(search).get("role");
  if (roleId) {
    const { auth } = await import("../js/api/auth.js");
    try { session.logout(); session.loginAs(await auth.demoUser(roleId)); return go("/home", { replace: true }); }
    catch { return go("/login", { replace: true }); }
  }
  const user = session.user;
  const m = match(path);
  if (!m) return go(user ? "/home" : "/login", { replace: true });
  if (m.opts.auth !== false && !user) return go("/login", { replace: true });
  if (m.opts.auth === false && user) return go("/home", { replace: true });

  current.cleanup?.(); current = { cleanup: null, guard: null };
  const can = code => Boolean(user?.permissions?.includes(code));
  const ctx = { params: m.params, query: new URLSearchParams(search), flow: m.opts.flow, user, can, go, drafts, refresh: render,
    back: fallback => history.length > 1 ? history.back() : go(fallback, { replace: true }), leave: path => { skipGuard = true; go(path, { replace: true }); } };
  const mod = await screens[m.screen]();
  if (my !== token) return;
  const view = await mod.default(ctx);
  if (my !== token || !view) return;
  const tabs = TABS.filter(t => !t.perm || can(t.perm));
  const tabPath = view.tab ? `/${path.split("/")[1]}` : null;

  frame().querySelector("[data-mobile-shell]")?.remove();
  const shell = document.createElement("div");
  shell.dataset.mobileShell = "";
  shell.className = "flex min-h-0 flex-1 flex-col";
  frame().prepend(shell);
  shell.innerHTML = html`
    ${view.title ? html`<header class="flex h-14 shrink-0 items-center gap-1 border-b border-neutral-20 bg-neutral-10 px-2">
      <button type="button" class="flex size-10 items-center justify-center rounded-full text-green-600" aria-label="Back" data-back>${icon("arrow-back", "text-2xl")}</button>
      <h1 class="min-w-0 truncate text-lg font-bold text-green-600">${view.title}</h1></header>` : ""}
    <main id="screen" class="min-h-0 flex-1 overflow-y-auto ${view.tab ? "bg-white" : "bg-white"}">${view.body}</main>
    ${view.bottom ? html`<div id="bottom">${view.bottom}</div>` : ""}
    ${view.tab ? html`<nav class="grid shrink-0 border-t border-neutral-20 bg-white pb-1" style="grid-template-columns:repeat(${tabs.length},1fr)" aria-label="Tabs">${tabs.map(t => html`<a href="#${t.path}" class="flex flex-col items-center gap-0.5 pt-2 text-[11px] font-medium ${tabPath === t.path ? "text-green-600" : "text-neutral-50"}" ${tabPath === t.path ? html`aria-current="page"` : ""}>${icon(tabPath === t.path ? t.icon : t.iconOff, "text-[26px]")}${t.label}</a>`)}</nav>` : ""}`;
  shell.querySelector("[data-back]")?.addEventListener("click", async () => {
    if (view.guard && !(await view.guard())) return;
    skipGuard = true; ctx.back(view.back ?? "/home");
  });
  current.guard = view.guard ?? null;
  current.cleanup = view.mount?.(shell, ctx) ?? null;
}

// "Discard Changes?" guard also covers tab taps and browser back.
let lastHash = location.hash;
window.addEventListener("hashchange", async () => {
  if (current.guard && !skipGuard) {
    const target = location.hash;
    history.replaceState(null, "", lastHash);
    if (!(await current.guard())) return;
    skipGuard = true; location.hash = target; return;
  }
  skipGuard = false; lastHash = location.hash; const scenario = new URLSearchParams(location.search).get("scenario");
const chapter = scenario
  ? await bootScenario(scenario, {
      clear: () => ["stock-in", "stock-out", "adjustment"].forEach((f) => drafts.clear(f)),
      signIn: (user) => { session.logout(); session.loginAs(user); },
    })
  : null;
await render();
if (chapter) startChapter(chapter);
});
const scenario = new URLSearchParams(location.search).get("scenario");
const chapter = scenario
  ? await bootScenario(scenario, {
      clear: () => ["stock-in", "stock-out", "adjustment"].forEach((f) => drafts.clear(f)),
      signIn: (user) => { session.logout(); session.loginAs(user); },
    })
  : null;
await render();
if (chapter) startChapter(chapter);
