# fe-html — Implementation Plan

## Execution update — 2026-11-30

WP-1 through WP-8 have mock-backed page implementations and registered routes. All sidebar leaf routes resolve to implemented pages rather than placeholders. Existing WP-0 work and unrelated local changes were preserved.

| Package | Implementation | Verification |
|---|---|---|
| WP-1 / WP-2 | Master Data CRUD, role permissions, product/customer/project BC workflows, assignments, allowed products, yards | Logic/API checks PASS; browser NOT RUN |
| WP-3 / WP-4 | Admin/customer orders, shared detail/actions, create/edit wizard, replacement claims | Logic/API checks PASS; browser NOT RUN |
| WP-5 / WP-6 | Stock/scan/history, adjustments, broken products, planning, monitor and plan report | Algorithm/API checks PASS; browser NOT RUN |
| WP-7 | Four report pages using shared report fixtures and aggregations | Logic/API checks PASS; browser NOT RUN |
| WP-8 | Delivery Calendar, BC Integration Logs, User Guide integrated with role registry | Logic/API checks PASS; browser NOT RUN |

Cross-package checks: `node scripts/check-modules.mjs --complete` validates local imports, route loaders, icons, permission codes and absence of sidebar placeholders. Syntax checks and `git diff --check` pass. Browser verification is blocked by this environment (`spawn EPERM` / Chromium IPC `Access is denied (0x5)`); §7 visual/mobile/browser items remain **NOT RUN**, not accepted QA.

Verification commands: `node scripts/master-data-check.mjs`, `node scripts/orders-check.mjs`, `node scripts/inventory-check.mjs`, `node scripts/reports-settings-check.mjs`, `node scripts/settings-check.mjs --logic-only`, and `node scripts/check-modules.mjs --complete`. All passed. The module check inspects 154 JavaScript files and loads 68 routes with zero sidebar placeholders.

Additional parity regressions passed: `node scripts/master-data-render-check.mjs`, `node scripts/orders-parity-check.mjs`, `node scripts/orders-combobox-check.mjs`, `node js/pages/projects/order-logic.test.js`, `node scripts/inventory-render-check.mjs`, `node scripts/reports-settings-parity-check.mjs`, `node scripts/search-select-check.mjs`, and `node --experimental-vm-modules scripts/lifecycle-check.mjs`. These execute real render/event helpers with bounded fixtures; they do not certify visual 1:1.

Correction scope: BC import mapping, immutable Admin protection, canonical project/product order choices, replacement sorting, planning source/lane grouping, dry-mass concrete volume, initial stock balances, partial date filters and route lifecycle defects are fixed. Source floating fields, selectors, table headers/pagers, modal geometry, theme, Auth and dashboard shell were aligned to source code and existing reference images. Accepted deviations in section 8 still apply.

Verification details: [WP-1/WP-2 checks](docs/testing/wp1-wp2-checks.md), [WP-7/WP-8 checks](docs/testing/wp7-wp8-checks.md); each domain's plan records its additional checks and limits.

Goal: replicate the UI of `../fe-feat-166` (React Router 7 + Ant Design) as plain HTML + JS (ES modules) with
**Basecoat UI 1.3.0** and **mock data**. No build step, no framework. Everything is reached from `index.html`.

This file is the handoff for executing agents. Read sections 1–4 once, then take a work package from section 6.

---

## 1. Run

ES modules do not load from `file://`. Serve the folder:

```sh
cd fe-html && python -m http.server 5599      # or: npx serve .
# open http://localhost:5599/#/auth/login
```

Mock accounts (password `password`):

| Email | Type | Sees |
|---|---|---|
| `admin@joegreen.test` | INTERNAL, permission `*` | admin menus (Orders, Inventory, Master Data, Reports, Settings) |
| `customer@joegreen.test` | EXTERNAL, 2 projects | customer menus (Projects, User Guide); "Create Order" only when active project `bsoStatus === "IN_PROGRESS"` |

## 2. What the foundation already has (status: Executed, browser-checked)

```
fe-html/
  index.html                 Basecoat CDN + Tailwind browser runtime + @theme mapping + #app + #toaster
  css/theme.css              brand token overrides only (--primary #3bb047 …), light + .dark
  assets/                    logo, auth image, avatar, empty.svg, truck.png (copied from fe-feat-166/public)
  js/
    main.js                  boots router
    router.js                hash router (#/path?query), auth/permission guards, layout switching, page lifecycle
    routes.js                route table; menu paths without a real page fall back to pages/placeholder.js
    menu.js                  admin + customer sidebar menus with permission codes (copied from sidebar.tsx)
    auth.js                  mock session in localStorage: user, activeProjectId, has(permission), home()
    api.js                   aggregates js/api/<domain>.js
    api/_util.js             delay, fail, paginate, nextId
    api/{auth,projects,notifications,trucks}.js
    mock/{users,projects,notifications,trucks}.js
    lib/dom.js               html`` (auto-escape), raw(), esc(), $, toast(), capitalize()
    lib/form.js              validate(form) inline errors, values(form), busy(form, fn)
    lib/icons.js             icon(name) — Lucide paths, add-only
    components/page-title.js pageTitle({ title, description, action, backUrl })
    components/data-table.js dataTable({ columns, rows, meta }) + Prev/Next (data-page)
    components/status-badge.js
    components/confirm.js    confirm({...}) -> Promise<boolean> (Basecoat alert-dialog)
    layouts/auth-layout.js   2-column login layout
    layouts/dashboard-layout.js  sidebar, header (project switch, notifications popover, user menu, theme, logout)
    pages/auth/{login,forgot-password}.js
    pages/{403,notifications,placeholder}.js
    pages/master-data/{truck-list,truck-detail}.js   <-- REFERENCE PAGES, copy their pattern
```

Verified in browser: login (+validation, error toast), redirect by user type, sidebar active state, permission
→ 403, customer project switch rebuilds menu, Truck list filter via URL, delete confirm + toast, Truck detail,
notifications popover, theme toggle, logout. Not checked: mobile width (390px), dark-mode visuals.

## 3. Contracts (do not change without updating every caller)

**Page module** — `js/pages/<domain>/<name>.js`:

```js
export default async function SomePage(el, { params, query, path, navigate }) {
  document.title = "Title | JOE Green";
  el.innerHTML = html`...`;              // el = fresh per-route host inside the layout outlet
  // attach listeners on `el` (it is wiped on next route, so they die with it)
  return () => { /* optional cleanup: timers, window/document listeners, charts */ };
}
```

- `params` from `:id` segments, `query` is `URLSearchParams`, `navigate(path, { replace })`.
- Register in `js/routes.js` → `explicit` array: `{ path, layout: "dashboard", permission, page: () => import(...) }`.
  More specific static paths (`/x/add`) must be listed **before** `/x/:id`.
- Filters/pagination live in the URL query (replaces `useSearchParams` hooks). See `truck-list.js#setQuery`.

**Mock API** — `js/api/<domain>.js` exports one object of async functions, data in `js/mock/<domain>.js`.
Return shapes must follow the backend (`../backend-feat-166`, and `fe-feat-166/app/sdk` generated types), e.g.
lists return `{ data, meta: { page, pageSize, total } }`. Mutations change the in-memory array (reset on reload — fine).

**Rendering** — always `html```; interpolations are escaped. Use `raw()` only for trusted markup. Never build
HTML with `+` from data.

## 4. Conventions

- Basecoat markup only: read `components/<name>.md` in the basecoat skill, but **the shipped CSS wins**
  (`basecoat.cdn.min.css` 1.3.0). Verified selectors: `.btn[data-variant|data-size]`, `.badge[data-variant]`,
  `.card > header/section/footer`, `.field > label + input` (+ `[role=alert]`, `data-invalid`), `.select`,
  `.table` in `.table-container`, `.dropdown-menu > button + [data-popover] > [role=menu] > [role=menuitem]`,
  `.popover > button + [data-popover]`, `dialog.alert-dialog`, `dialog.dialog`, `.sidebar`, `.tabs`, `.empty`,
  `.button-group`, `.skeleton`, `#toaster.toast({category,title,description})`. No `.pagination` class exists.
- Basecoat JS auto-inits dynamically inserted components (MutationObserver) — no manual init needed.
- No hand-written component CSS. Only tokens in `css/theme.css`. Tailwind utilities for layout. No raw hex in markup.
- No `space-x/y-*`; use `flex gap-*`. `min-w-0` on flex/grid children holding tables.
- Status = variant + icon + label (see `status-badge.js`; extend its MAP, don't fork it).
- Permissions: `auth.has("module.entity.action")` to show/hide actions (replaces `<Can>`). Codes are in
  `fe-feat-166` source and `backend-feat-166/src/constants/permissions/`.
- Mapping AntD → Basecoat:

  | AntD | Here |
  |---|---|
  | `Table` | `dataTable()` |
  | `Segmented` | `.button-group` of `.btn` with `aria-pressed` |
  | `Select` | native `select.select` (searchable: Basecoat `.select` combobox) |
  | `Modal` | `dialog.dialog` + `showModal()` (build `components/modal.js` in WP-0) |
  | `Popconfirm`/`ConfirmAction` | `confirm()` |
  | `notification.*` | `toast(category, title, description)` |
  | `Tabs` | `.tabs` |
  | `Drawer` | `dialog.sheet` |
  | `DatePicker` | `input type=date/month` inside `.field` |
  | `Upload` | `input type=file` + preview (WP-0 `components/upload.js`) |
  | `Tag` | `.badge` |
  | `Skeleton`/`Spin` | `.skeleton` / `animate-pulse` |
  | `Steps` | build `components/steps.js` (WP-0) |
  | chart.js | ApexCharts (`apexcharts@3.54.1` from jsDelivr), colors from `--chart-*` |
  | react-qr-scanner | `html5-qrcode@2.3.8` from jsDelivr, or manual code input fallback |
  | react-medium-image-zoom | click image → `dialog.dialog` with full image |

- External scripts: load lazily inside the page that needs them (dynamic `<script>` once), pinned version.
- Copy labels/texts/column titles/messages exactly from the source `.tsx` so the UI matches. **Exception (Owner decision 2026-11-30): obvious source bugs are fixed, not copied** — each per-menu doc marks them with "Owner decision".

## 5. Parallel-work rules (avoid merge conflicts)

1. Each work package owns: `js/pages/<domain>/**`, `js/api/<domain>.js`, `js/mock/<domain>.js`.
2. Shared files are **add-only, one line per entry**: `js/routes.js` (`explicit` array), `js/api.js`
   (import + key), `js/lib/icons.js` (new keys). Never reorder or reformat existing lines. Exception: the router
   takes the first match, so a static route (`/x/add`) is inserted directly **above** its `/x/:id` sibling.
3. Do not edit `router.js`, `dashboard-layout.js`, `lib/dom.js`, `lib/form.js`, existing components.
   Need a change there? Note it under "Requests to foundation" at the bottom of this file instead.
4. New shared components go in `js/components/` only in WP-0. Domain-only helpers stay inside the domain folder.

## 6. Work packages

Source root: `fe-feat-166/app/routes/`. LOC = total lines of the source folder (rough size).

**Per-menu detail (screens, exact copy, mock contracts, ownership): [docs/plan/README.md](docs/plan/README.md).**
The per-menu doc wins over the summary tables below when they differ.

### WP-0 — Shared components (single agent, do first; blocks the rest)

| Build | Used by |
|---|---|
| `components/modal.js` — `openModal({ title, body, footer, size })` returns `{ el, close }`, wraps `dialog.dialog` | everywhere |
| `components/filter-bar.js` — search input (debounced → query), status button-group, selects | all list pages |
| `components/steps.js` — horizontal stepper | create order, production planning add, adjustment, QR add |
| `components/upload.js` — file input + image preview, returns object URL (mock) | product, truck add, customer |
| `components/charts.js` — `bar/line/doughnut(el, opts)`, loads ApexCharts once, re-renders on `basecoat:themechange`, returns destroy | reports, stock |
| `components/image-zoom.js` | truck, product, order detail |
| `lib/format.js` — date (`Intl`, `DD MMM YYYY` like dayjs output in source), number, ton/m² | everywhere |
| Extend `status-badge.js` with order/replacement/category/reason statuses from `components/display-*-status.tsx` | orders, reports |
| Pages: `auth/reset-password.js` (`auth.reset-password.tsx`), `settings/profile.js` (`_dashboard.settings.profile`) | — |

Done when: each component has one usage on a scratch page or in Truck add (WP-1), and the checklist in §7 passes.

### WP-1 — Master Data (simple CRUD) — start right after WP-0

| Route | Source | LOC |
|---|---|---|
| `/master-data/truck/add`, `/master-data/truck/:id/edit` | `master-data.truck.add`, `.truck.$id.edit._index` | 449 |
| `/master-data/user-management` (+ `/add`, `/:id`, `/:id/edit`) | `master-data.user-management.*` | 743 |
| `/master-data/role-management` (+ add/detail/edit, permission tree) | `master-data.role-management.*` | 739 |
| `/master-data/product` (+ add/detail/edit) | `master-data.product.*` | 2448 |

### WP-2 — Master Data (customer / project / yard)

| Route | Source | LOC |
|---|---|---|
| `/master-data/customer-management` (+ add, `:id`, `:id/edit`, `:id/users/add`, `:id/users/:userId`, `.../edit`) | `master-data.customer-management.*` | 2684 |
| `/master-data/project-management` (+ add, `:id`, `:id/edit`) | `master-data.project-management.*` | 2917 |
| `/master-data/yard-configuration` (+ add, `:id`, `:id/edit`) | `master-data.yard-configuration.*`, `components/yard-configuration-*.tsx` | ~600 |

Read `fe-feat-166/docs/features/master_data/yard-configuration.md` first.

### WP-3 — Orders (admin)

| Route | Source | LOC |
|---|---|---|
| `/orders/order-list-and-tracking` | `orders.order-list-and-tracking._index` | 501 |
| `/orders/order-list-and-tracking/:id` (+ `/edit`) | `orders.order-list-and-tracking.$id.*` | 2253 |
| `/orders/create-order` | `orders.create-order` (reuses projects create-order partials) | 399 |
| `/orders/order-replacement` | `orders.order-replacement._index` | 851 |

Logic helpers to port as plain functions: `app/lib/order-*.ts`, `truck-tolerance.ts`, `replacement-claim-reasons.ts`.

### WP-4 — Projects (customer)

| Route | Source | LOC |
|---|---|---|
| `/projects/order-history` (+ `/:id`, `/:id/edit`) | `projects.order-history.*` | 986 |
| `/projects/create-order` (multi-step, largest form) | `projects.create-order` | 3691 |
| `/projects/order-replacement` (+ `/create`) | `projects.order-replacement.*` | 1183 |

WP-3 and WP-4 share order mock data → WP-3 owns `api/orders.js` + `mock/orders.js`; WP-4 only reads it
(coordinate: WP-3 creates the files first with list/get/create).

### WP-5 — Inventory: stock & adjustment

| Route | Source | LOC |
|---|---|---|
| `/inventories/inventory-management` (+ `/:id`) | `inventories.inventory-management.*` | 210 |
| `/inventories/adjustment` (+ `/:id`) | `inventories.adjustment.*` | 1995 |
| `/inventories/broken-product` (not in menu, keep route) | `inventories.broken-product._index` | 510 |

Read `fe-feat-166/docs/features/stock_movement/{scan-report,stock-report,undo}.md` first. QR scan steps: use manual
code input + optional html5-qrcode.

### WP-6 — Inventory: planning & QR

| Route | Source | LOC |
|---|---|---|
| `/inventories/production-planning` (+ `/add`, `/:id`, `/:id/edit`) | `inventories.production-planning.*`, `app/lib/production-planning*.ts` | 1356 + lib |
| `/inventories/sales-order-planning-monitor` (+ `/:id`) | `inventories.sales-order-planning-monitor.*` | 176 |
| `/inventories/production-plan-report` (+ `/:id`) | `inventories.production-plan-report.*` | 617 |

Read `fe-feat-166/docs/features/stock_movement/production-planning.md` and `sales-order-planning-monitor.md`
first. Skip `production-plan-demo` and `debug/` folders (prototype/debug only) unless asked.
`bin-packer` logic: port the used function or keep the precomputed result in mock data.

### WP-7 — Reports (needs WP-0 charts)

| Route | Source | LOC |
|---|---|---|
| `/reports/order-trend` | `reports.order-trend._index` | 586 |
| `/reports/product-contribution` | `reports.product-contribution._index` | 495 |
| `/reports/customer-activity` | `reports.customer-activity._index` | 623 |
| `/reports/broken-products` | `reports.broken-products._index` | 666 |

### WP-8 — Settings

| Route | Source | LOC |
|---|---|---|
| `/settings/setting-calendar` | `settings.setting-calendar._index` | 710 |
| `/settings/bc-integration-logs` | `settings.bc-integration-logs._index` | 1198 |
| `/settings/user-guide` | `settings.user-guide._index` | 1556 |

**Skipped (Owner decision 2026-11-30):** QR Generator (Legacy) and Stock Management (Legacy) — removed from the sidebar. Adjustment ports `generateItemCode` itself.

### Order of execution

```
WP-0 ──► WP-1, WP-2, WP-3, WP-5, WP-6, WP-7, WP-8   (parallel)
WP-3 (orders api/mock) ──► WP-4
```

## 7. Definition of done (per page)

- [ ] Route registered; reachable from the sidebar; guarded by the same permission as the source.
- [ ] Same title, columns, labels, filters, actions, empty state and messages as the source `.tsx`.
- [ ] Filters/pagination in URL query; reload keeps state; Back works.
- [ ] Mock API used through `api.<domain>`; loading state shown; errors → `toast("error", ...)`.
- [ ] Forms use `.field` + `validate()`; read `values(form)` **before** `busy()` (disabled inputs drop out of FormData).
- [ ] No console errors. No horizontal page scroll at 390px. Dark mode readable.
- [ ] No new CSS outside `css/theme.css`; all data interpolated through `html```.
- [ ] Checked in a browser by the agent (state what was clicked); mark unchecked items as `NOT RUN`.

## 8. Known deviations from fe-feat-166 (accepted for now)

- Sidebar toggle hides the sidebar fully (Basecoat behavior) instead of shrinking to an 80px icon rail.
- Header environment badge and debug header preview (`app-environment-badge.tsx`, `debug/header-preview`) not ported.
- Customer project selection modal after login (`modal-select-project.tsx`) replaced by auto-selecting the first
  project + header dropdown (Owner decision 2026-11-30: confirmed, final).
- Sidebar icons are Lucide equivalents, not the custom SVGs in `app/assets/*-icon.tsx`.

## Requests to foundation

Resolved in the source-parity correction pass: per-route DOM hosts and stale-response isolation; filter focus restoration; source table pagination/sorting; searchable pickers; modal/image/chart cleanup; source theme, form geometry, sidebar/header and Auth sizing. Existing callers were checked with module, render/event and domain regression scripts. Browser, mobile, dark-mode and pixel comparison remain NOT RUN.
