# Notification

| | |
|---|---|
| Menu path | `/notifications` (not in sidebar; reached from the header bell popover "View all notifications" / item click) |
| Visible to | INTERNAL and EXTERNAL |
| Permission | none |
| Work package | WP-8 (gap fix on existing foundation page) |
| Depends on | `pageTitle`, `api.notifications` (exists) |
| Size | 103 LOC, complexity Low |
| Status | Implemented with URL pagination, size chooser and retry. Preview and pagination checked 2026-12-14. |

Source: `fe-feat-166/app/routes/_dashboard.notifications._index/{route,notification-list}.tsx`; header popover `fe-feat-166/app/routes/_dashboard/header.tsx:70-175`.

## Routes
| Hash path | Page file | Source | Permission |
|---|---|---|---|
| `/notifications` | `js/pages/notifications.js` (edit existing; already registered in `js/routes.js`) | `_dashboard.notifications._index/route.tsx` | none |

## Screens

### `/notifications`
- Meta/page title: **`Notification`** (singular), description `Track, manage, and process all orders in one place.` (`route.tsx:8-16`).
- List (`notification-list.tsx:18-62`), `section py-6` padding:
  - Each item: row with rounded 4px, `padding 12px 16px`, `margin-bottom 4px`, `cursor: pointer`; background `#e6f7ff` (→ `bg-primary/10` or `bg-muted`) when `!isRead`, transparent when read. AntD List renders a bottom divider between items.
  - Title line: `title` (`font-semibold text-sm`) left; right `New` tag (blue, `text-xs`) only when unread.
  - Description: `message` in `text-xs text-muted-foreground mb-1` **truncated to one line**; below it `createdAt` as `new Date(createdAt).toLocaleString()` or `-` (`text-xs`, lighter).
  - Clicking an item does nothing in source (no handler).
- Loading: AntD List spinner while `isLoading` → skeleton rows.
- Empty: AntD List default empty ("No data") → keep fe-html `No notifications` (matches header popover copy, `header.tsx:110`).
- Pagination (`:64-75`), right-aligned below list: page + pageSize in **component state** (not URL), default 1 / 10, size changer on.

### Header popover in `js/layouts/dashboard-layout.js`
- Source loads `list({ page: 1, pageSize: 20 })` + unread count. Item click → close + navigate `/notifications`. **View All** → `PATCH /v1/notifications/read` once **per unread id** in the loaded list, then navigate (`header.tsx:146-160`). Empty state `No notifications`.
- Updated 2026-12-14 by user request. Show the five most recent unread entries, plus the full unread count.
  **View all notifications** marks only the previewed entries as read and opens the inbox even with no unread entries.

### Order events in the source application

The backend uses `usecases/notification/NotifyOrderEventUseCase.ts` and the direct insert in
`usecases/order/CreateOrderUseCase.ts`. The inbox is scoped by user and, for customers, active project.

| Event | Trigger | Recipient |
|---|---|---|
| ORDER_CREATED | Customer creates an order | Active customer approvers on that project |
| ORDER_SENT | Customer approves or an internal user creates the order | Active admin approvers |
| ORDER_REJECTED_BY_CUSTOMER | Customer rejects | Order creator |
| ORDER_REJECTED_BY_ADMIN | Admin rejects | Order creator |
| ORDER_REVISION_SUBMITTED | Customer resubmits a rejected order | Active customer approvers on that project |

The mock adds historical sent events and admin rejections from `orderLogs`. Customer-only events require
corresponding customer activity, absent in the staging samples.

## Role settings · 2026-12-15

- [x] Apply [role preferences](../master-data/role-management.md) when delivering each event above.
- [x] Keep historical notifications and per-user read state. Seed the Marketing Admin preview with five
  distinct sent orders because staging has no login for that role.
- [x] Verify both rejection paths, revision, approval, project scope and persisted preferences in
  `scripts/notification-check.mjs`. Journey 3.7 generates a customer order for the active project.

## Original gaps: existing `fe-html/js/pages/notifications.js` vs source
| # | Gap | Fix |
|---|---|---|
| 1 | Title `Notifications`, no description | `pageTitle({ title: "Notification", description: "Track, manage, and process all orders in one place." })`; `document.title = "Notification | JOE Green"` |
| 2 | Items are separate `.card`s with `gap-3` | list rows (`divide-y` or `flex-col gap-1`), unread rows tinted background, read rows transparent |
| 3 | Badge `New` is default variant | blue/info look: `.badge` `data-variant="outline"` with `--chart-4` tint (no raw hex) |
| 4 | Message not truncated, title `<b>` | `font-semibold text-sm` title; message `text-xs truncate` |
| 5 | No pagination; `api.notifications.list()` returns a plain array | add `list({ page, pageSize })` → `{ data, meta }` and use `dataTable`-style Prev/Next (or a small pager); keep page in URL `?page=` (fe-html convention instead of component state) |
| 6 | No loading state | skeleton (3 `.skeleton h-14`) before await |
| 7 | No error handling | `toast("error", "Unable to Load Notifications", err.message)` |
| 8 | `createdAt` missing → crash-free `-` | render `-` when empty |
| 9 | Mock has 3 rows | extend `mock/notifications.js` to ~25 rows (mixed read/unread, types) so 2+ pages exist |

## Data (mock API)
- Source calls: `queries.notification.list({ page, pageSize })` → `GET /v1/notifications/me?page&pageSize&status` → `{ data: records, total: count }`; header also `GET /v1/notifications/unread-count` → `{ count }`, `PATCH /v1/notifications/read { id }`.
- `js/api/notifications.js` (foundation-owned file; changing `list` signature affects `dashboard-layout.js` line 72 → keep backward compatible):
  - `list({ page, pageSize, status } = {})` → when called without args return the array as today, OR add a new `page({ page, pageSize })` → `{ data, meta: { page, pageSize, total } }`. Prefer adding `page()` to avoid touching the layout.
  - `markRead(id)` → `{ ok: true }` (optional, for parity).
- `js/mock/notifications.js` record: `{ id: number, title, message, UserId: string, ProjectId: string|null, type: string, ref: string, RefId: string, isRead: boolean, createdAt: ISO, updatedAt: ISO|null }` (`sdk/model/v1-notifications-me-get200-response-data-records-inner.ts`). Newest first.

## Business logic to port
None.

## Basecoat mapping notes
- AntD `List` → `<ul class="flex flex-col divide-y">`; AntD `Pagination` → reuse `dataTable` pager markup (`data-page` buttons) or Prev/Next `.btn` pair.

## Acceptance checklist
- [x] Title `Notification`. ~~Use the order list description verbatim.~~ Replaced 2026-12-14 with inbox-specific copy.
- [x] Unread rows tinted and show `New`; read rows plain.
- [x] Long messages truncate on desktop and wrap on narrow screens (2026-12-14).
- [x] 25 Admin mock rows → 3 pages at 10/page; `?page=2` survives reload.
- [x] Header preview and navigation. ~~Keep the unpaged list call.~~ Replaced 2026-12-14 by an unread page of five so the count and preview come from the same query.

## Out of scope / deviations / open questions
- Page size chooser implemented; URL `pageSize` is preserved and changing size resets page to 1.
- Source item click on this page has no action; `ref`/`RefId` deep-links are not implemented anywhere — do not invent them.
