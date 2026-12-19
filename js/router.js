// Hash router: #/path?query. Works on any static server, no rewrite rules needed.
import { routes } from "./routes.js";
import { auth, setSampleViewer } from "./auth.js";
import { homePath } from "./menu.js";
import { html } from "./lib/dom.js";
import { createHashNavigation } from "./lib/hash-navigation.js";
import { pageLoading } from "./components/page-loading.js";

const layouts = {
  auth: () => import("./layouts/auth-layout.js"),
  dashboard: () => import("./layouts/dashboard-layout.js"),
  plain: () => import("./layouts/plain-layout.js"),
};

const hashNavigation = createHashNavigation(render);
export const navigate = hashNavigation.navigate;

function match(pathname) {
  const parts = pathname.split("/").filter(Boolean);
  for (const r of routes) {
    const rp = r.path.split("/").filter(Boolean);
    if (rp.length !== parts.length) continue;
    const params = {};
    if (rp.every((seg, i) => (seg.startsWith(":") ? ((params[seg.slice(1)] = decodeURIComponent(parts[i])), true) : seg === parts[i])))
      return { route: r, params };
  }
  return null;
}

let current = { layoutName: null, layout: null, cleanup: null, pathname: null };
let token = 0;

function rememberFocus(outlet) {
  const input = document.activeElement;
  if (!input || !outlet?.contains(input) || !(["INPUT", "TEXTAREA", "SELECT"].includes(input.tagName) || input.tagName === "BUTTON" && input.getAttribute("role") === "combobox")) return null;
  return { tagName: input.tagName, id: input.id, name: input.name, label: input.getAttribute("aria-label"), start: input.selectionStart, end: input.selectionEnd };
}

function restoreFocus(host, saved) {
  if (!saved || !(saved.id || saved.name || saved.label)) return () => {};
  let observer, timeout;
  const stop = () => { observer?.disconnect(); clearTimeout(timeout); };
  const apply = () => {
    if (!host.isConnected) { stop(); return; }
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) { stop(); return; }
    const input = [...host.querySelectorAll('input, textarea, select, button[role="combobox"]')].find(el => !el.hidden && el.tagName === saved.tagName && (saved.id ? el.id === saved.id : saved.name ? el.name === saved.name : el.getAttribute("aria-label") === saved.label));
    if (!input) return;
    input.focus({ preventScroll: true });
    if (typeof saved.start === "number") { try { input.setSelectionRange(saved.start, saved.end); } catch {} }
    stop();
  };
  observer = new MutationObserver(apply);
  observer.observe(host, { childList: true, subtree: true });
  timeout = setTimeout(stop, 3000);
  apply();
  return stop;
}

async function render() {
  const my = ++token;
  const [pathname = "/", search = ""] = location.hash.slice(1).split("?");
  setSampleViewer(null);
  const user = auth.user;

  if (pathname === "/" || pathname === "") return navigate(user ? homePath() : "/journeys", { replace: true });

  const m = match(pathname);
  const route = m?.route ?? { layout: user ? "dashboard" : "auth", page: null };
  let sample;
  if (route.layout === "dashboard" && new URLSearchParams(search).has("sample")) {
    const { previewFor } = await import("./pages/journey-samples.js");
    if (my !== token) return;
    sample = previewFor(location.hash);
    if (sample && !user) {
      const { api } = await import("./api.js");
      const { ROLE_ID } = await import("./mock/roles.js");
      const demo = await api.auth.demoUser(ROLE_ID.ADMIN);
      if (my !== token) return;
      setSampleViewer({ ...demo, permissions: demo.permissions });
    }
  }
  if (route.layout === "dashboard" && !auth.user) return navigate("/auth/login", { replace: true });
  if (route.layout === "auth" && user && m) return navigate(homePath(), { replace: true });
  if (route.permission && !auth.has(route.permission)) return navigate("/403", { replace: true });

  const savedFocus = current.pathname === pathname ? rememberFocus(current.layout?.outlet) : null;
  current.cleanup?.();
  current.cleanup = null;

  if (current.layoutName !== route.layout || sample || current.sample) {
    current.sample = !!sample;
    const mod = await layouts[route.layout]();
    if (my !== token) return;
    current.layout?.destroy?.();
    current.layoutName = null;
    const layout = await mod.default(document.getElementById("app"));
    if (my !== token) return layout.destroy?.();
    current.layout = layout;
    current.layoutName = route.layout;
  }
  current.layout.update?.(pathname);

  const outlet = current.layout.outlet;
  if (!route.page) {
    outlet.innerHTML = html`<div class="p-10 text-center"><h1 class="text-2xl font-bold">404</h1><p class="text-muted-foreground">The requested page could not be found.</p><a class="btn mt-4" data-variant="outline" href="#/">Back to home</a></div>`;
    return;
  }

  outlet.innerHTML = pageLoading();
  try {
    const page = (await route.page()).default;
    if (my !== token) return;
    // A route owns its host. Replacing only innerHTML left listeners attached to
    // the persistent layout outlet, and pending page requests could overwrite a
    // later route. Detached hosts make both lifetimes independent.
    const host = document.createElement("div");
    host.className = "min-w-0";
    host.dataset.pageHost = "";
    outlet.replaceChildren(host);
    if (sample) {
      const banner = document.createElement("section");
      banner.className = "border-b bg-muted/30 p-4 lg:px-6";
      banner.innerHTML = html`<div class="flex items-center justify-between gap-3">
        <span class="font-medium">Sample Data · ${sample.caseLabel} · ${sample.code}</span>
        <a class="btn" data-variant="outline" href="#/journeys?view=samples&category=${encodeURIComponent(sample.category)}">Sample Data</a></div>
        <p class="text-sm text-muted-foreground">${sample.summary}</p>
        ${sample.status.includes("SIMULATED") ? sample.preview() : ""}`;
      outlet.prepend(banner);
      host.inert = true;
    }
    current.pathname = pathname;
    const ctx = {
      params: m.params, query: new URLSearchParams(search), path: pathname, navigate,
      beforeLeave: hashNavigation.beforeLeave,
      replaceCurrentUrl: hashNavigation.replaceCurrentUrl,
    };
    // Shared source-style pagination widgets use the route's existing query
    // contract. Modal-local pagers remain owned by their modal controllers.
    const updatePagination = patch => {
      const q = new URLSearchParams(location.hash.split("?")[1] ?? "");
      Object.entries(patch).forEach(([key, value]) => q.set(key, String(value)));
      navigate(`${pathname}?${q}`);
    };
    host.addEventListener("change", e => {
      if (e.defaultPrevented || !e.target.closest?.("[data-table-page-size]")) return;
      const pageSize = Number(e.target.value);
      if (Number.isInteger(pageSize) && pageSize > 0 && pageSize <= 100) updatePagination({ page: 1, pageSize });
    });
    host.addEventListener("keydown", e => {
      if (e.defaultPrevented || e.key !== "Enter" || !e.target.closest?.("[data-table-go-page]")) return;
      const page = Number(e.target.value), max = Number(e.target.max);
      if (!Number.isInteger(page) || page < 1) return;
      e.preventDefault(); updatePagination({ page: max > 0 ? Math.min(page, max) : page });
    });
    const cleanup = await page(host, ctx);
    if (my === token) {
      const stopFocus = restoreFocus(host, savedFocus);
      current.cleanup = () => { stopFocus(); if (typeof cleanup === "function") cleanup(); };
    }
    else cleanup?.();
  } catch (e) {
    console.error(e);
    if (my === token) outlet.innerHTML = html`<div class="p-10"><div class="alert" data-variant="destructive"><h2>Failed to load page</h2><section>${e.message}</section></div></div>`;
  }
}

// Called on login/logout so the layout (menus, header) is rebuilt for the new user.
export function resetLayout() {
  current.cleanup?.();
  current.layout?.destroy?.();
  current = { layoutName: null, layout: null, cleanup: null, pathname: null };
}

export const refresh = () => render();

export function start() {
  hashNavigation.start();
}
