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

// A sample page can use a temporary mock viewer. Never persist it or replace a signed-in role.
let viewer;
export function setSampleViewer(user) { viewer = user; }

export const auth = {
  get user() { return read()?.user ?? viewer ?? null; },
  get activeProjectId() { return read()?.activeProjectId ?? null; },
  save(user, activeProjectId = null) {
    // Never persist the temporary sample viewer; it is in-memory only.
    if (user && user === viewer) return;
    try { localStorage.setItem(KEY, JSON.stringify({ user, activeProjectId })); } catch {}
  },
  setProject(id) { this.save(this.user, id); },
  signout() {
    try { localStorage.removeItem(KEY); } catch {}
    // S3: never leave scan drafts (js/lib/scan-draft.js keys) for the next person on this browser.
    // Inlined so this file does not import scan-draft, which imports auth.
    try { Object.keys(localStorage).filter(name => name.startsWith("jg-web-draft-")).forEach(name => localStorage.removeItem(name)); } catch {}
    try { Object.keys(sessionStorage).filter(name => name.startsWith("jg-web-draft-")).forEach(name => sessionStorage.removeItem(name)); } catch {}
  },
  has(permission) { return hasPermission(this.user, permission); },
};
