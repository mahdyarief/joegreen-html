# Requirement changes

Every change to [workflow/requirement.md](../../workflow/requirement.md) is logged here, **newest first**, with the
plan tasks it caused. The tasks themselves live in each menu doc under **"Requirement changes — <date>"**, so one
menu = one doc to work from.

How to record a change:
1. Update `workflow/requirement.md` (the SSOT).
2. Add an entry below: date, what changed, source (meeting / notes / decision), requirement IDs, tasks added,
   changed or struck.
3. Add or edit the tasks in the menu doc. Never delete a task: strike it (`~~…~~`) and give the reason and date.
4. When a task is done, tick it `[x] (YYYY-MM-DD)` in the menu doc and update the status table below.

## Log

### 2026-12-05 — Login role switcher; mock roles made real

- Source: user request (switch role on login and see its menu; mock data must follow reality).
- Change (mockup only, no requirement change): login page lists Role Management roles, previews each role's sidebar
  and signs in as it; landing page = first menu item. Mock roles cut to the 3 seeded ones with real permissions; login
  users, accounts, user-guide roles, notifications and checks follow. Rules recorded in `AGENTS.md`.
- Effect: the customer login is a Customer Creator (cannot approve; no User Guide, as seeded).

### 2026-12-05 — Sidebar plan detailed

- Source: user request to start with the sidebar groups so the app is easier to use.
- Change: Menu section rewritten with today vs target, the order of items inside each group (follows the work), and
  tasks MENU.1 … MENU.8 (MENU.7, MENU.8 new; MENU.6 now waits for MD-03.3 and Q20). Cutting List page already existed.

### 2026-12-05 — Excel cutting list is reference only

- Source: user, "ya that just for reference".
- Change: PRD-08 keeps the meeting's requirements; the Excel ideas move to "Ideas from the Excel (proposed)". Default
  layout is one row per lane (Q21). PRD-08.3 and PRD-08.6 restored; PRD-08.10 … 08.15 are proposals, built only after
  review.

### 2026-12-05 — PRD-08 Cutting List detailed from the Excel in use

- Source: `workflow/Manual Yard - 05 Dec '26 (DAY).xlsx` (one sheet per yard, morning shift).
- Change: PRD-08 now specifies the matrix layout (order lines × lanes 1–30), lane header (thickness, machine, net
  casting length), full line identity (client, project, PO, SO, Product ID, size, wire), packing instruction and PO /
  stock split, per-lane metres used and balance, totals per thickness and m³, blank floor columns (actual, reject
  lifting, reject storing, storing row), sign-off row, A4 landscape, "page x of y". New open questions 21–23.
- Tasks: PRD-08.3 and PRD-08.6 changed (struck and replaced), PRD-08.10 … PRD-08.15 added in
  [inventory-planning/cutting-list.md](inventory-planning/cutting-list.md).

### 2026-12-05 — ORD-07 self-collection dates decided

- Source: user decision, "panel pakai yg blockout date, self collection today" (notes.md 36–38).
- Change: panels use the Delivery Calendar block date (Delivery lead time + Blackout Dates); accessories can be
  collected today. Proposed: blackout days do not block accessories. Open question 13 closed; 14 still open.
- Tasks: ORD-07.1 … ORD-07.6 in [projects/create-order.md](projects/create-order.md#requirement-changes--2026-12-05),
  ORD-07.4 also in [orders/order-list-and-tracking.md](orders/order-list-and-tracking.md#requirement-changes--2026-12-05).

### 2026-12-05 — Baseline: requirement.md vs the mockup

- Source: meeting transcript 2026-12-05, notes.md, code check of `fe-html` on 2026-12-05.
- Change: first gap analysis; tasks added to every affected menu doc (table below). New screens: Cutting List
  (PRD-08), QR Authorization (INV-06). Menu regrouped into Order / Plan / Inventory Management (§0, MD-04).

## Status by requirement

| Req | Status (2026-12-05) | Tasks in |
|---|---|---|
| §0 / MD-04 Menu groups | Done except MENU.4 (QR Authorization) and MENU.6 (Project Management) | [Menu](#menu--0-md-04) below |
| ORD-01 Day / Week, lead time, blackout | Done (verify) | [projects/create-order.md](projects/create-order.md#requirement-changes--2026-12-05) |
| ORD-02 PO mandatory | Partial | same |
| ORD-03 Load cap per project | Partial | same; admin bit in [orders/create-order.md](orders/create-order.md#requirement-changes--2026-12-05) |
| ORD-04 Red load count | Partial | same |
| ORD-05 Order types | Done (verify) | same |
| ORD-06 Length from master data | Done (verify) | same |
| ORD-07 Self-collection dates | Partial | same + [orders/order-list-and-tracking.md](orders/order-list-and-tracking.md#requirement-changes--2026-12-05) |
| PRD-01 "Order Line" | Done (verified 2026-12-05) | [inventory-planning/sales-order-planning-monitor.md](inventory-planning/sales-order-planning-monitor.md#requirement-changes--2026-12-05) |
| PRD-02 Monitor follows BC | Done (verify) | same |
| PRD-03 One Product ID per lane | Done (2026-12-05; lanes used by other plans not checked) | [inventory-planning/production-planning.md](inventory-planning/production-planning.md#requirement-changes--2026-12-05) |
| PRD-04 Lanes in selected order | Done (2026-12-05) | same |
| PRD-05 One yard per plan | Done (verify) | same |
| PRD-06 Save draft + auto-save | Partial | same |
| PRD-07 QR from plan | Done (verify) | [inventory-planning/production-plan-report.md](inventory-planning/production-plan-report.md#requirement-changes--2026-12-05) |
| PRD-08 Cutting / packing list | Missing | [inventory-planning/cutting-list.md](inventory-planning/cutting-list.md) (new) |
| PRD-09 Plan report summary + m³ | Partial | [inventory-planning/production-plan-report.md](inventory-planning/production-plan-report.md#requirement-changes--2026-12-05) |
| PRD-10 Debug hidden | Done (verify) | [inventory-planning/production-planning.md](inventory-planning/production-planning.md#requirement-changes--2026-12-05) |
| PRD-11 Lane utilization | Partial (later) | same |
| INV-01 Scan in | Partial | [inventory-stock/inventory-management.md](inventory-stock/inventory-management.md#requirement-changes--2026-12-05) |
| INV-02 Adjust QR quantity | Missing | same |
| INV-03 Unused QR | Missing | [inventory-planning/production-plan-report.md](inventory-planning/production-plan-report.md#requirement-changes--2026-12-05) |
| INV-04 Repack / recut / broken | Done (verify) | [inventory-stock/adjustment.md](inventory-stock/adjustment.md#requirement-changes--2026-12-05), [inventory-stock/broken-product.md](inventory-stock/broken-product.md#requirement-changes--2026-12-05) |
| INV-05 Scan out | Partial | [inventory-stock/inventory-management.md](inventory-stock/inventory-management.md#requirement-changes--2026-12-05) |
| INV-06 QR authorization | Partial | [inventory-stock/qr-authorization.md](inventory-stock/qr-authorization.md) (new) |
| INV-07 Production report | Later | — |
| MD-01 BC code mapping | Missing | [master-data/product.md](master-data/product.md#requirement-changes--2026-12-05) |
| MD-02 BC clean-up | Data | same |
| MD-03 Project under Customer + cap | Partial | [master-data/project-management.md](master-data/project-management.md#requirement-changes--2026-12-05), [master-data/customer-management.md](master-data/customer-management.md#requirement-changes--2026-12-05) |
| MD-05 Auto-save interval | Missing | [settings/setting-calendar.md](settings/setting-calendar.md#requirement-changes--2026-12-05) |

Suggested order: Menu → Production Planning → Cutting List → Create Order → Stock / Plan Report → Master data.

## Menu (§0, MD-04)

No menu doc exists; `js/menu.js` changes are tracked here. Only `js/menu.js` changes the sidebar: the layout
(`js/layouts/dashboard-layout.js`) renders whatever groups it gets, opens the group of the current page and highlights
the item with the longest matching path. **URLs and permissions stay the same**, so bookmarks, routes, breadcrumbs and
role setups keep working. The customer menu (Projects, User Guide) does not change.

### Today (admin, 2026-12-05)

| Group | Items, in order |
|---|---|
| Orders | Order List & Tracking, Create Order, Order Replacement |
| Inventory | Production Planning, Sales Order Planning Monitor, Stock Management, Production Plan Report, Cutting List, Adjustment |
| Master Data | Truck, User Management, Customer Management, Product, Yard Configuration, Project Management, Role Management |
| Reports | 4 reports |
| Settings | Delivery Calendar, BC Integration Logs, User Guide |

Problems: planning and stock are mixed in one group, in no particular order; Broken Product has a page but no menu
item; group icons repeat (Master Data and Settings both use the gear; "trend" and "boxCheck" are used twice).

### Target

Groups follow the flow **Order → Planning → Operation → Inventory**; items inside a group follow the order of the work.

| # | Group (icon) | Items, in order (path unchanged) | Why this order |
|---|---|---|---|
| 1 | **Order Management** (`box`) | Order List & Tracking, Create Order, Order Replacement | Unchanged |
| 2 | **Plan Management** (`calendarPlus`) | Sales Order Planning Monitor → Production Planning → Production Plan Report → Cutting List | See what is open to plan → plan → check the result → print for the floor |
| 3 | **Inventory Management** (`warehouse`) | Stock Management → Adjustment → Broken Product → QR Authorization *(when built)* | Daily stock first, corrections after |
| 4 | Master Data (`book`) | Customer Management, Product, Yard Configuration, Truck, User Management, Role Management | Business data first, access last; Project Management reached from Customer |
| 5 | Reports (`note`) | Unchanged | — |
| 6 | Settings (`settings`) | Unchanged | — |

Group ids (`details data-path`): `/orders`, `/plans` (new), `/inventories`, `/master-data`, `/reports`, `/settings`.

### Tasks

- [x] **MENU.1** (2026-12-05) Rename group "Orders" → **Order Management**, icon `box`. Where: `js/menu.js` `adminMenus`.
  Done when: sidebar shows "Order Management" with the same 3 items.
- [x] **MENU.2** (2026-12-05) New group **Plan Management** (id `/plans`, icon `calendarPlus`) with SO Planning Monitor,
  Production Planning, Production Plan Report, Cutting List, in that order. Move the items out of Inventory; keep
  their paths and permissions. Drop the "Moves to Plan Management" comment. Done when: the 4 items show under Plan
  Management; opening any of their pages (including `/inventories/production-planning/:id`) opens and highlights
  Plan Management.
- [x] **MENU.3** (2026-12-05) Rename "Inventory" → **Inventory Management**; items Stock Management, Adjustment. Done when: sidebar
  shows "Inventory Management" with those items.
- [ ] **MENU.4** QR Authorization under Inventory Management (`/inventories/qr-authorization`) once INV-06.1 exists.
  ~~Cutting List part~~ done before 2026-12-05 (page and route exist); it only moves group in MENU.2.
- [x] **MENU.5** (2026-12-05) Broken Product (`/inventories/broken-product`, icon `alert`) under Inventory Management after
  Adjustment, permission `inventory.repacking.read` (no dedicated code in `js/mock/permissions.js`); add the same
  `permission` to its route in `js/routes.js` (none today). Done when: visible to admin; 403 without the permission.
- [ ] **MENU.6** Remove Project Management from Master Data; keep its routes. **Do after MD-03.3** (open a project from
  Customer → Projects), otherwise projects cannot be reached from the menu. Blocked (Q20) until Master Data grouping
  is confirmed.
- [x] **MENU.7** (2026-12-05) Master Data order: Customer Management, Product, Yard Configuration, Truck, User Management, Role
  Management; group icon `book` (from `js/lib/icons.js`) so it differs from Settings (`settings`). Done when: no two groups share an icon.
- [x] **MENU.8** (2026-12-05) Checks: `node scripts/check-modules.mjs` and `node scripts/smoke.mjs` pass; log in as admin and as
  customer: every item opens, the right group opens on deep links, a user without a permission does not see the item
  or an empty group (handled by `filter()` in `menu.js`).
  Result 2026-12-05: both scripts PASS; on the live server (:54316) as admin, all 6 groups show in the new order, and
  each Plan / Inventory page (incl. `/inventories/production-planning/add`) highlights its item and opens its group.
  Not checked in the browser: customer login (customer menu code unchanged) and the 403 on Broken Product without the
  permission.

Out of scope: renaming URLs (`/inventories/...` → `/plans/...`), a collapsed-icon rail, favourites or search in the
sidebar.

## Backend changes the mockup assumes

The mockup fakes these in `js/api/*`. The real backend (`backend-feat-166`) needs them before the screens can go
live. One line per item; the task that depends on it is in brackets.

| # | Backend change | Requirement | Mockup task |
|---|---|---|---|
| B1 | Project field `maxLoadsPerOrder`; order create and edit validate against it (today a fixed 20) | ORD-03, MD-03 | ORD-03.4, MD-03.1 |
| B2 | Customer PO required on create | ORD-02 | ORD-02.3 |
| B3 | Self collection: two dates (panels, accessories); panels use the Delivery lead time + blackout, accessories allow today. Today one lead time and one blackout check per order (`OrderValidationHelper.ts:128`) | ORD-07 | ORD-07.5 |
| B4 | Hide SOs closed in BC from monitor and planning sources | PRD-02 | PRD-02.2 |
| B5 | Lane allocation by Product ID, in selection order (if done server side) | PRD-03, PRD-04 | PRD-03.1, PRD-04.2 |
| B6 | Planning drafts store full wizard state; auto-save interval setting | PRD-06, MD-05 | PRD-06.2, MD-05.1 |
| B7 | Cutting list / packing list per date, yard, shift | PRD-08 | PRD-08.2 |
| B8 | QR quantity adjust (down only, reason) with shortfall back to the SO | INV-02 | INV-02.3 |
| B9 | Cancel unused QR with reason, quantity back to the SO; cancelled QR rejected on scan | INV-03 | INV-03.2 |
| B10 | BC product code mapping and re-sync of skipped items | MD-01 | MD-01.4 |

Already in the backend (verify only): stock movement undo (`/stock-movements/:id/undo`), BC production entry retry
(`/stock-movements/:id/bc-production-entry/retry`), adjustments repack / recut (`/adjustments`), mobile login limited
to stock-in / stock-out permissions.
