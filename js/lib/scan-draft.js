// Scan-list drafts shared by the web Stock In and Adjustment flows (mirrors mobile/app.js drafts).
// Journey runs keep drafts in sessionStorage so a scenario run starts clean; otherwise localStorage keeps
// a half-scanned list across a page reload.
import { auth } from "../auth.js";
import { isJourneyMode } from "../mock/persist.js";

const storage = () => (isJourneyMode() ? sessionStorage : localStorage);
const key = flow => `jg-web-draft-${auth.user?.id ?? "guest"}-${flow}`;

export const scanDraft = {
  get: flow => {
    try { return JSON.parse(storage().getItem(key(flow))) ?? []; } catch { return []; }
  },
  set: (flow, rows) => {
    try { storage().setItem(key(flow), JSON.stringify(rows)); } catch {}
  },
  clear: flow => {
    try { storage().removeItem(key(flow)); } catch {}
  },
  clearAll: () => {
    try {
      const match = `jg-web-draft-${auth.user?.id ?? "guest"}-`;
      const store = storage();
      Object.keys(store).filter(name => name.startsWith(match)).forEach(name => store.removeItem(name));
    } catch {}
  },
};
