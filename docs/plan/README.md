# Per-menu implementation plans

Upstream requirement: [workflow/requirement.md](../../workflow/requirement.md) (synced from the raw notes, feedback
and transcripts in `workflow/`). These plans turn it into the development brief and the mock app in this repo; when
they disagree, the requirement wins and the plan is updated.

One doc per sidebar menu (sub-routes included). Read `../../PLAN.md` first (contracts, conventions, parallel rules),
then the doc for your menu, then the source files it cites. Docs are source-derived plans; their Status and execution
notes distinguish implementation and logic/API checks from browser acceptance. See `../../PLAN.md` for the current execution summary. Browser checks for the new packages remain **NOT RUN** because this environment blocks Chromium startup.

## Requirement changes

Every change from `workflow/requirement.md` and the tasks it causes: [requirement-changes.md](requirement-changes.md) (log, status by requirement, menu regrouping, backend assumptions). Each menu doc carries its own tasks under **"Requirement changes — <date>"**.

## Index

| Group | Menu | Doc | WP | Complexity | Main dependency / risk |
|---|---|---|---|---|---|
| Orders (admin) | Order List & Tracking | [orders/order-list-and-tracking.md](orders/order-list-and-tracking.md) | WP-3 | High | **Owns `api.orders` + `api.replacementClaims` contract**; exports shared order detail + approval for Projects |
| | Create Order | [orders/create-order.md](orders/create-order.md) | WP-3 | Low (own) / High | Mounts the wizard built by WP-4; needs `api.projects.dropdown` |
| | Order Replacement | [orders/order-replacement.md](orders/order-replacement.md) | WP-3 | Med | Approve dialog per-row max-qty checks |
| Projects (customer) | Order History | [projects/order-history.md](projects/order-history.md) | WP-4 | Low-Med | Reuses order detail from WP-3 |
| | Create Order | [projects/create-order.md](projects/create-order.md) | WP-4 | High | **Owns the order wizard + `app/lib/order-*` port** (shared with admin create + edit) |
| | Order Replacement | [projects/order-replacement.md](projects/order-replacement.md) | WP-4 | Med | Uses `api.replacementClaims` from WP-3 |
| Inventory | Production Planning | [inventory-planning/production-planning.md](inventory-planning/production-planning.md) | WP-6 | High | Wizard real code lives in `production-plan-demo/`; owns `mock/production-plannings.js` |
| | Sales Order Planning Monitor | [inventory-planning/sales-order-planning-monitor.md](inventory-planning/sales-order-planning-monitor.md) | WP-6 | Low | Derived from planning mock |
| | Cutting List (new, PRD-08) | [inventory-planning/cutting-list.md](inventory-planning/cutting-list.md) | — | Med | New page + print; data from processed plans |
| | Production Plan Report | [inventory-planning/production-plan-report.md](inventory-planning/production-plan-report.md) | WP-6 | Med | Validate Lane write-back; added status/yard/search filters |
| | ~~QR Generator (Legacy)~~ | [inventory-planning/qr-generator.md](inventory-planning/qr-generator.md) | — | **Skipped** | Reference only |
| | Stock Management | [inventory-stock/inventory-management.md](inventory-stock/inventory-management.md) | WP-5 | Med | **Build first in WP-5**: shared list, scan input, `api.stock` |
| | ~~Stock Management (Legacy)~~ | [inventory-stock/stock-management.md](inventory-stock/stock-management.md) | — | **Skipped** | Reference only |
| | Adjustment | [inventory-stock/adjustment.md](inventory-stock/adjustment.md) | WP-5 | High | Backtracking fit check; owns `item-code-logic.js` |
| | QR Authorization (new, INV-06) | [inventory-stock/qr-authorization.md](inventory-stock/qr-authorization.md) | — | Low | Pending open question 10 |
| | Broken Product (route only) | [inventory-stock/broken-product.md](inventory-stock/broken-product.md) | WP-5 | Low-Med | Wired to mock (filters, scan, create) |
| Master Data | Truck | [master-data/truck.md](master-data/truck.md) | WP-1 | Low | Implemented with source sizes, image mapping, copy and read-only detail controls; browser QA pending |
| | User Management | [master-data/user-management.md](master-data/user-management.md) | WP-1 | Low | Owns `api.accounts` (Customer Mgmt reuses) |
| | Role Management | [master-data/role-management.md](master-data/role-management.md) | WP-1 | Med | Permission tree with all 91 real codes |
| | Product | [master-data/product.md](master-data/product.md) | WP-1 | High | Conditional fields/locks, BC import modal |
| | Customer Management | [master-data/customer-management.md](master-data/customer-management.md) | WP-2 | Med | Needs EXTERNAL role ids from Role Mgmt; BC import modal |
| | Project Management | [master-data/project-management.md](master-data/project-management.md) | WP-2 | Med-High | Extends `mock/projects.js` in place (full shape in doc) |
| | Yard Configuration | [master-data/yard-configuration.md](master-data/yard-configuration.md) | WP-2 | Med | Lane table totals must update without re-render |
| Reports | Order Volume & Trend | [reports/order-trend.md](reports/order-trend.md) | WP-7 | Low-Med | Shared report mock shape |
| | Product Contribution | [reports/product-contribution.md](reports/product-contribution.md) | WP-7 | Low-Med | Top-5 + "Others" doughnut |
| | Customer Activity | [reports/customer-activity.md](reports/customer-activity.md) | WP-7 | Med | Customer filter scopes all sections (owner-approved source bug fix) |
| | Customer Complaint / Panel Replacement | [reports/broken-products.md](reports/broken-products.md) | WP-7 | Med-High | 4 independent sections, date validation |
| Settings | Delivery Calendar | [settings/setting-calendar.md](settings/setting-calendar.md) | WP-8 | Low-Med | First 100 blackouts, client paging |
| | BC Integration Logs | [settings/bc-integration-logs.md](settings/bc-integration-logs.md) | WP-8 | Med | Every status in mock, exact detail mapping |
| | User Guide | [settings/user-guide.md](settings/user-guide.md) | WP-8 | Med | Differs by role/permission |
| | Profile (route only) | [settings/profile.md](settings/profile.md) | WP-0 | Low | Shows logged-in user from mock |
| | Notifications | [settings/notifications.md](settings/notifications.md) | WP-0 | Low | Title "Notification"; add paged API, keep bell API |
| | Auth (login/forgot/reset) | [settings/auth.md](settings/auth.md) | WP-0 | Low-Med | Reset password; no select-project modal |
| Prototype | Guided journeys + free-use auto save | [guided-journey/README.md](guided-journey/README.md) | — | Med | Showcase layer only; chapter list to confirm (G-1) |

## Ownership decisions (settled across docs)

| Shared thing | Owner | Consumers |
|---|---|---|
| `api/orders.js`, `mock/orders.js`, `api/replacementClaims.js` | WP-3 Orders | WP-4, WP-7 |
| Order detail view + approval actions (`renderOrderDetail`, `mountOrderApproval`, `replacementActions`) | WP-3 | WP-4 Order History |
| Order wizard + ported `app/lib/order-*.ts`, `truck-tolerance.ts` | WP-4 Projects | WP-3 Create Order, WP-4 edit |
| `api/accounts.js` (managed users; not the login `mock/users.js`) | WP-1 User Mgmt | WP-2 Customer Mgmt |
| Roles + permission registry mock | WP-1 Role Mgmt | WP-2 (EXTERNAL roles), WP-8 User Guide |
| `mock/projects.js` full shape (extend in place) | WP-2 Project Mgmt | header, WP-3/4 |
| `mock/production-plannings.js` | WP-6 Production Planning | Monitor, Plan Report |
| `api.stock` + scan input | WP-5 Stock Management | Legacy, Adjustment |
| `item-code-logic.js` (`generateItemCode`) | WP-5 Adjustment | — |
| Status badge variants | WP-0 (`status-badge.js`) | all — docs list needed statuses |

Execution order inside the plan: WP-0 → (WP-1, WP-2, WP-3, WP-5, WP-6, WP-7, WP-8) → WP-4 after WP-3's orders
api/mock exists → WP-3 Create Order after WP-4 wizard. Within WP-5 build Stock Management first; WP-5 Adjustment
owns its item-code logic (QR Generator skipped).

## Foundation changes already applied (from doc requests)

- `bsoStatus` enum is `IN_PROGRESS | COMPLETED`; `menu.js` shows customer "Create Order" only for `IN_PROGRESS`
  (`isProjectBsoOrderable`). Mock projects 1/2 updated.
- Mock customer gained `order.order.update_own`, `order.order.approve_customer`, `order.order.print_detail`,
  `order.replacement_claim.create`.
- `auth.has()` and route `permission` accept an array (any of).
- `dataTable` footer shows `1-10 of 12`.
- `confirm()` defaults to the `ConfirmAction` copy (`Delete Confirmation` / `Are you sure you want to delete this
  item? This action cannot be undone.` / `Confirm`).
- PLAN.md §5: static routes (`/x/add`) go directly above their `/x/:id` sibling.

## Owner decisions (2026-11-30)

1. **Project selection after login**: auto-select the first project; no modal. (`settings/auth.md`, PLAN.md §8)
2. **Source bugs**: fix them, do not copy. Fixed in docs: Truck description, Broken Product description, Stock list `#`
   page offset, Customer Activity customer filter (all sections), Product Contribution table title, BC Logs status
   filter (`Skipped`/`Stale`), Projects replacement CANCEL button type. Grep `Owner decision` in the docs.
3. **Legacy menus**: skipped (QR Generator, Stock Management Legacy); removed from `js/menu.js`.
4. **Broken Product** and **Profile**: wired to mock data (see the notes at the top of each doc). Mock users now carry
   profile fields.
5. **Production Plan Report**: status, yard and code-search filters added.

Still open (minor, defaults stated in the docs): Product has no "Add New Product" button in the source (default: none);
Project Management "Remove User" has no confirm in the source (default: none).
