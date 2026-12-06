# Journey 0 · Master data setup

Part of [Guided journeys](README.md). Added 2026-12-06 (user: start from master data setup: what is synced from BC
and what is configured when BC changes). Runs before Journey 1: orders need customers, projects, products and yards.

| # | Chapter | Persona · signed in as | App | Ends when | Source |
|---|---|---|---|---|---|
| 0.1 | Set the BC mapping rules | Admin · Admin | Web | Mapping saved | MD-01 |
| 0.2 | Sync customers from BC | Admin · Admin | Web | Customer imported | `bcIntegration/customer` |
| 0.3 | Sync products from BC and publish | Admin · Admin | Web | Product published | MD-01, MD-02 |
| 0.4 | Sync projects (BSO) and set them up | Admin / Sales · Admin | Web | Load cap saved, self collection set, project users shown | MD-03, ORD-03 |
| 0.5 | Sync yard lanes and set capacity | Admin · Admin | Web | Yard saved | `bcIntegration/resource`, yard configuration |

## What comes from BC and what is set here

Order = the daily sync crons in `backend-feat-166/.env.example` (each step needs the one before).

| Cron | BC → app | Set in the app | Mock today |
|---|---|---|---|
| — | (local, first) BC mapping rules R1–R7 | everything (MD-01) | **Built 2026-12-06** |
| — | (local) Delivery Calendar, trucks, roles / users | everything | Built |
| 00:30 | Customer | other details, customer users | Import / Sync From BC |
| 01:00 | Item → Product Master, through the mapping | publish / unpublish only | Import / Sync From BC; skip reason per row |
| 02:30 | BSO → Project + allowed products (BSO lines) | status, address, contact, self-collection mode per product, accounts, **load cap** | Sync built; **cap field missing (MD-03)** |
| 03:00 | Resource → yard lanes | yard grouping, lane capacity (m) | Sync built |
| 03:00 | Released production orders | — | not checked |

When BC changes:

- New product code / prefix → add the mapping (0.1), search or sync items again.
- Wrong product data (e.g. max length 7,710) → fix in BC, re-sync, check BC Integration Logs (MD-02).
- New customer / BSO → import, then set the project's local config (0.4).
- BSO line changed or inactive → after sync the product is no longer orderable on that project.
- Lane added / removed in BC → appears after yard sync (set capacity) or is marked `MISSING_FROM_BC`.
- A product deleted in the app is not re-imported (R7): restore it.

## Tasks

- [x] 0-1 Chapter list (this doc, `js/tour/journeys.js`).
- [x] 0-2 MD-01 BC mapping page + skip reason in the import preview (2026-12-06; see `master-data/product.md`).
- [x] 0-3 (2026-12-06) MD-03 project under Customer + load-cap field (closes the admin side of ORD-03): "Max Loads per
  Order" on project edit, saved by `api.projects.update`, shown on project detail; the field is on the
  `master_data.project.update` route. Customer → Projects links to the project detail / edit (MD-03.3 verified).
- [x] 0-4 (2026-12-06) Walked 0.1–0.5 in the mock as Admin at 1440×900. Fixed: the tour overlay is removed with the
  import dialog (emit close after `modal.close()`); `/journeys` redirected signed-in users away, so Exit never landed;
  the end card crashed when a chapter has no next.
- [x] 0-5 (2026-12-06) Steps of 0.1–0.5 in `js/tour/journeys.js`, `data-tour` targets on the screens they point at,
  and the events they wait for (`mapping:saved`, `bc:import-opened`, `bc:searched`, `customer:imported`,
  `product:imported`, `bc:import-closed`, `product:published`, `project:saved`, `yard:saved`).
- [x] 0-6 (2026-12-06, user: "stepnya kurang detail … belum ngisi udah submit") 0.1 walks the edit step by step:
  BC Mapping → Add row under R1 → type QX → choose its panel type → Save. Example = `QX07064076003000W30`, the
  unmapped-prefix row in `js/mock/bc-items.js`. Steps wait on `mapping:row-added` / `mapping:key-set` /
  `mapping:value-set` with `done.match` (engine.md), so Save before filling never ends the chapter.
- [x] 0-7 (2026-12-06, user: "pastikan semua journey 0 detail") 0.2–0.5 one action per step, on real seed rows:
  0.2 C-00015 (type, Search, tick, Import, Close); 0.3 QX search shows the R1 skip, then PC07064076003000W30 → "BC
  Panel 1", search, Edit, Published, Save; 0.4 C-00001 → PRJ-0001: load cap, Save, Allowed Products, self collection,
  Customer Users; 0.5 view, Edit, lane capacity, Save. Each chapter walked headless to "complete" doing the real
  actions (no Skip). 0.4 shows the users instead of assigning one: every active user of C-00001 is already on PRJ-0001
  and PRJ-0002 in the seed, and other C-00001 projects have no allowed products.
