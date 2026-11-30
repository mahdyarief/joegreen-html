# WP-7 / WP-8 verification

Implementation: four report pages and three Settings pages registered with source permissions, mock APIs, URL filters and pagination. Source bugs follow the owner decisions in `docs/plan/`.

## Executed — PASS

The source-parity correction pass also executes:

- `node --experimental-vm-modules scripts/lifecycle-check.mjs`: the real router with bounded DOM/layout fixtures; fresh route hosts, stale request isolation, removed click handlers, query-filter focus/caret and combobox focus restoration.
- `node scripts/reports-settings-parity-check.mjs`: real HTML/event helpers for source table/field structure, numeric sort/reset, escaping, date-range partial selection, modal close/result lifecycle, image-preview cleanup, chart replacement/theme/disposal.
- `node scripts/search-select-check.mjs`: real shared picker selection/clear/search, required-field validation isolation, ArrowUp/Down/Enter/Escape, disabled states, changed options and complete cleanup.

Source styles were compared with `app/providers/theme-provider.tsx`, `app/components/page-title.tsx`, Auth and Settings/Reports TSX, and the existing reference PNGs under `../test-case/results`. This is source/reference inspection, not a screenshot comparison of the new HTML.

`node scripts/reports-settings-check.mjs`

- Reports: date/customer/product filtering, pagination and shared totals; daily/weekly/monthly bucket keys and zero-filled periods; product Others aggregation; Customer Activity customer filter applies to summary, ranking and table.
- Complaints: summary/status/reason/detail/trend totals agree, ranking uses affected quantity, reason filter scopes ranking/details, valid empty data keeps zero reasons. All four date validation messages and six-month month-end clamp checked.
- Settings: lead-time updates, blackout CRUD/status, every BC display status, superseded filtering, retry eligibility and summary, guide role visibility, abortable upload, create/PATCH/delete and requirement to retain a file.

`node scripts/settings-check.mjs --logic-only`

- BC summary text, superseded mapping and detail mapping.
- Guide PATCH omits unchanged files/roles, emits null on removal and uses a replacement upload id.

Syntax checked with `node --check`; `git diff --check` passed.

Integrated check: `node scripts/check-modules.mjs --complete` inspects 154 JavaScript files and loads 68 routes, validates static icon names and route permission codes, and confirms zero sidebar placeholders. Master Data, Orders and Inventory regression scripts also passed in separate processes after integration.

## Browser — NOT RUN

Playwright Chrome launch returned `spawn EPERM`. Native Chromium headless shell terminated at `mojo/public/cpp/platform/platform_channel.cc` with `Access is denied (0x5)`. A single-process attempt briefly exposed CDP on port 9340, but the renderer then terminated with the same IPC failure before page testing could begin. This was not a successful browser session.

Consequently clicks, live console output, chart rendering, dark-mode readability and 390px overflow remain **NOT RUN**. No screenshot or visual acceptance is claimed.

Prepared local browser regression: serve `fe-html` on `http://127.0.0.1:5599`, run `node scripts/settings-check.mjs`. It reuses `../test-case/node_modules/playwright`, covers Settings form/mutation/navigation/permission flows and writes desktop/mobile screenshots to the OS temporary directory. Optional `WP8_CDP` connects to an already running local browser debugging endpoint. The browser suite has not yet reached execution because launch is blocked.

## Accepted limits

- In-memory mutations and blob uploads reset on full reload. Seeded guide file links use `about:blank`; newly uploaded files open their actual object URLs.
- No real Business Central worker, email, upload service or backend API is contacted.
- Reports use their independent shared report fixtures, as allowed by the report plans. Customer/Product controls now use searchable Basecoat popovers.
- Current-page column sorting is implemented. Report tables use source simple pagination with quick jumpers and page-size controls; Notifications uses numbered pagination with a size chooser. URL `pageSize` is honored. Complaint picker anchor disabling uses explicit date validation with native date inputs.
- Visual/pixel equivalence, Basecoat runtime interaction, 390px layout, dark-mode rendering and actual browser console output still require browser QA. Passing fixture/event checks does not certify visual 1:1.
