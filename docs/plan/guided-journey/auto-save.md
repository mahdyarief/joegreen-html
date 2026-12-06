# Module: free-use auto save (`js/mock/persist.js`)

Part of [Guided journeys](README.md). Free use keeps what the user creates across reloads; a guided journey always
starts from the seed and never saves (mode in sessionStorage `jg-mode`, set by the [engine](engine.md)).


- **What:** the mutable mock exports (orders, plannings, stock bundles and movements, adjustments, broken products,
  roles, accounts, customers, projects, settings, notifications); the exact list is task P-1.
- **Restore:** at boot, before the first render, when mode is `free`: read `jg-proto-state`, and put each saved
  value back **in place** (`array.splice(0, length, …saved)`, `Object.assign` for objects), so every module that
  imported it sees the saved data.
- **Save:** every mock API call resolves through `delay()` / `fail()` in `js/api/_util.js`; schedule one debounced
  save (300 ms) there. Mobile `data.js` writes to the same shared mock arrays, so it saves the same way.
- **Versioning:** the snapshot stores a `seed` version; when the mock seed changes (bumped by hand in
  `persist.js`) the old snapshot is dropped, so new code never reads an old shape.
- **Reset data:** on the entry page (Free use card), in the web user menu, and on mobile Profile; confirm dialog,
  then clear `jg-proto-state` + `jg-mobile-*` and reload.
- **Limits:** one browser only; two tabs = last save wins (no live sync); localStorage quota error → toast
  "Changes can no longer be saved, reset data", saving stops.
- Mobile derived lists (batches, `byCode`) are rebuilt from the shared arrays after restore, not saved twice.

## Tasks

- [x] A-1 (2026-12-06) Mutable mock exports listed in `js/mock/persist.js` (JSON-safe arrays/objects + `validations` Map serialized as entries; `mobileBatches` shared in `js/mock/stock.js`).
- [x] A-2 (2026-12-06) `js/mock/persist.js`: restore in place, 300 ms debounced save from `js/api/_util.js` + `mobile/data.js` (+ `pagehide` flush), `SEED_VERSION = 1`, `QuotaExceededError` handler.
- [x] A-3 (2026-12-06) Restore at boot in web `js/main.js` and `mobile/app.js` (free mode only); `rebuildMobileData()` rebuilds `bundles`, `byCode`, `stockBundleById`, `batches`.
- [x] A-4 (2026-12-06) Reset data: `#/journeys` entry page, web user menu (`dashboard-layout.js`), mobile Profile (`mobile/screens/profile.js`).
- [x] A-5 (2026-12-06) Checked in headless Chrome: free-use create survives reload, Reset clears `jg-proto-state`, `?scenario=bc-mapping` starts from seed without loading saved state.
