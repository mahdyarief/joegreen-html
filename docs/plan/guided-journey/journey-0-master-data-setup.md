# Journey 0 · Master data setup

Part of [Guided journeys](README.md). Added 2026-12-06 (user: start from master data setup: what is synced from BC
and what is configured when BC changes). Runs before Journey 1: orders need customers, projects, products and yards.

| # | Chapter | Signed in as | Ends when |
|---|---|---|---|
| 0.1 | Set the BC mapping rules | Admin | QX mapping is saved (MD-01) |
| 0.2 | Sync customers from BC | Admin | C-00015 appears in Customer Management |
| 0.3 | Recover a skipped BC item and publish it | Admin | QX is published and the same pull is reviewed in BC Integration Logs (MD-01, MD-02) |
| 0.4 | Import a BSO and onboard the customer | Admin → Customer Creator | BSO-25002 is imported for C-00015, QX is allowed, the customer user is assigned and places a self-collection order (MD-03, ORD-03, ORD-07) |
| 0.5 | Sync a lane and verify its planning capacity | Admin | YRD-B-L01 can be picked with the saved capacity, then becomes unavailable after BC removes it |
| 0.6 | Check product removal, failed pulls, and return | Admin | Failed pull preserves QX, complete pull marks it inactive, return restores Published (MD-08) |
| 0.7 | Set concrete density for planning | Admin | XS Waterproof, X2 and the fallback values are saved (MD-06) |
| 0.8 | Manage the panel type catalog | Admin | Admin opens the add form, deactivates X2 and makes it active again (MD-09) |

All chapters are Web and start on their own seed. Use Free use: Web for a continuous session. Chapters 0.4 and
0.6 set up the QX product so they can be started on their own. Chapter 0.4 also imports the demo customer and
prepares an unassigned account using its BC fixture. The customer user is assigned during the chapter.

The guided overlay uses the same pages and actions as Free use. Product pulls use **Sync From BC** and the
real integration run detail. Yard verification uses **View Lane Usage** on the standard yard detail and opens
the lane in Production Plan Report. Project onboarding uses **Preview Create Order** and the order form's
regular date fields. Chapters 0.1, 0.7 and 0.8 use **Product Settings** in the Master Data sidebar to reach
**BC Mapping**, **Concrete Density** and **Panel Types**. Walkthrough preparation can stage a BC response without changing the app screen.

## What comes from BC and what is set here

The cron times below are reference from `backend-feat-166/.env.example`. The mock runs manual pulls and
selected imports against local fixtures.

| Cron | BC → app | Set in the app |
|---|---|---|
| 00:30 | Customer details | Status, other details, customer users |
| 01:00 | Items → Product Master, via BC mapping | Panel type catalog, mapping, publication status |
| 02:30 | Blanket Sales Order (BSO) → project and allowed products | Project status, address, contact, load cap, self collection and users |
| 03:00 | Resources → yard membership | Yard status and net lane capacity in metres |
| 03:00 | Released production orders | Addressed in Plan Management |
| — | Local settings | Truck, calendar, concrete density, roles and access |

- For a new or corrected BC item, find the item in the import preview, fix the named mapping rule or correct the source data in BC, then pull again. Integration Logs shows the row outcome. Product 164's actual BC length correction is a BC UAT data task.
- For a missing or returned BC item, a complete pull records status changes and restores automatically inactivated products on return. An interrupted pull leaves product statuses alone. R7 still blocks bringing back a soft-deleted Product Master by importing it.
- For a new or changed BSO, import the customer, then import or sync from its Projects tab. The global Project Management menu gives a second path to the same project details. The BSO lines drive availability. Active local settings such as account assignments, cap and self collection survive a refresh.
- New and returning lanes need capacity. Production Planning takes its yard choices from active Yard Configuration records and hides lanes missing from BC. Each plan assigns a Product ID to a lane for its date and shift.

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

- [x] **0-8** (2026-12-06) Replace the queue-only master-data pulls with simulated data updates and integration run details. Guide the QX recovery through the same product, customer onboarding through the BSO, and the yard handoff to planning.
- [x] **0-9** (2026-12-06) Add the MD-08 lifecycle and MD-06 density chapters. Cover API edge cases in `scripts/journey-0-integration-check.mjs`.

- [x] **0-10** (2026-12-06) Share the same app controls in the guide and Free use. Stage lifecycle responses in the demo feed and use the real Sync, Lane Usage, Create Order and Concrete Density screens.

- [x] **0-11** (2026-12-06) Move Concrete Density to Product alongside BC Mapping and guide the user through that normal entry point.
- [x] **0-12** (2026-12-06) Guide Admin through the Panel Types editor, explain the item prefix fields, then
  deactivate and reactivate X2 using the same controls as Free use.
- [x] **0-13** (2026-12-06) Point chapters 0.1, 0.7 and 0.8 at the Product Settings sidebar menu and its index.
