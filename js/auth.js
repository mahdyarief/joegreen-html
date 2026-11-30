// Session kept in localStorage (mock only, no real token).
const KEY = "jg.session";

function read() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? null; } catch { return null; }
}

export const auth = {
  get user() { return read()?.user ?? null; },
  get activeProjectId() { return read()?.activeProjectId ?? null; },
  save(user, activeProjectId = null) {
    try { localStorage.setItem(KEY, JSON.stringify({ user, activeProjectId })); } catch {}
  },
  setProject(id) { this.save(this.user, id); },
  signout() { try { localStorage.removeItem(KEY); } catch {} },
  // permission: one code, or an array meaning "any of".
  has(permission) {
    const p = this.user?.permissions ?? [];
    if (!permission || p.includes("*")) return true;
    return [].concat(permission).some((c) => p.includes(c));
  },
  home() {
    return this.user?.permissionType === "INTERNAL" ? "/orders/order-list-and-tracking" : "/projects/order-history";
  },
};
