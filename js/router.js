// Hash router: #/path?query. Works on any static server, no rewrite rules needed.
import { routes } from "./routes.js";
import { auth } from "./auth.js";
import { html } from "./lib/dom.js";

const layouts = {
  auth: () => import("./layouts/auth-layout.js"),
  dashboard: () => import("./layouts/dashboard-layout.js"),
};

export const navigate = (path, { replace = false } = {}) => {
  const url = "#" + path;
  if (replace) location.replace(url);
  else location.hash = path;
};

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

let current = { layoutName: null, layout: null, cleanup: null };
let token = 0;

async function render() {
  const my = ++token;
  const [pathname = "/", search = ""] = location.hash.slice(1).split("?");
  const user = auth.user;

  if (pathname === "/" || pathname === "") return navigate(user ? auth.home() : "/auth/login", { replace: true });

  const m = match(pathname);
  const route = m?.route ?? { layout: user ? "dashboard" : "auth", page: null };
  if (route.layout === "dashboard" && !user) return navigate("/auth/login", { replace: true });
  if (route.layout === "auth" && user && m) return navigate(auth.home(), { replace: true });
  if (route.permission && !auth.has(route.permission)) return navigate("/403", { replace: true });

  current.cleanup?.();
  current.cleanup = null;

  if (current.layoutName !== route.layout) {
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

  outlet.innerHTML = html`<div class="p-10 text-muted-foreground animate-pulse">Loading…</div>`;
  try {
    const page = (await route.page()).default;
    if (my !== token) return;
    outlet.innerHTML = "";
    const ctx = { params: m.params, query: new URLSearchParams(search), path: pathname, navigate };
    const cleanup = await page(outlet, ctx);
    if (my === token) current.cleanup = typeof cleanup === "function" ? cleanup : null;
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
  current = { layoutName: null, layout: null, cleanup: null };
}

export const refresh = () => render();

export function start() {
  addEventListener("hashchange", render);
  render();
}
