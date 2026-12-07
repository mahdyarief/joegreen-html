// Session kept in localStorage (mock only, no real token).
const KEY = "jg.session.staging-2026-12-07";

function read() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? null; } catch { return null; }
}

// permission: one code, or an array meaning "any of". Pure, so the login role preview can check any user.
export function hasPermission(user, permission) {
  const p = user?.permissions ?? [];
  if (!permission || p.includes("*")) return true;
  return [].concat(permission).some((c) => p.includes(c));
}

export const auth = {
  get user() { return read()?.user ?? null; },
  get activeProjectId() { return read()?.activeProjectId ?? null; },
  save(user, activeProjectId = null) {
    try { localStorage.setItem(KEY, JSON.stringify({ user, activeProjectId })); } catch {}
  },
  setProject(id) { this.save(this.user, id); },
  signout() { try { localStorage.removeItem(KEY); } catch {} },
  has(permission) { return hasPermission(this.user, permission); },
};
