# JOE Green FE — Blackbox Test Plan (Admin Account)

**Target environment:** `https://joe-green-dev.ujiaplikasi.com/`
**Test account:** `admin@gmail.com` / `Password1!`
**Tester role:** Internal (Admin) — full INTERNAL permission scope
**Scope:** Functional blackbox of authentication, authorization, dashboard shell, master data, inventory/QR, orders, projects, reports, and cross-cutting UI/UX/security behavior.
**Prepared from:** `fe-feat-166` static review (see `app/routes/`, `app/queries/`, `app/providers/`, `app/api/client.ts`).

> **Heads-up about the tooling.** The `fastmcp-browser` tool is not available in this environment, so the cases below are written for a human-driven run. Each scenario gives the entry URL, preconditions, exact steps, and the expected result so they can be executed one-for-one in Chrome/Edge against the dev URL. Browser DevTools (Network + Application) should stay open to capture the API calls and `localStorage` state changes referenced in the steps.

---

## 0. Test Environment & Conventions

- **Browser:** Chrome or Edge (latest).
- **Incognito window:** use it so cached auth state from prior sessions does not interfere. Before each test case, clear `localStorage` (Application → Storage → Clear site data) and reload.
- **DevTools:** Network tab filtered to `Fetch/XHR`; Application tab to watch `localStorage` keys `token` and `auth-user`.
- **Test data assumptions** (verify in the seeded dev DB):
  - At least 1 active customer, 1 active product, 1 project assigned to the admin user.
  - Admin has `permissionType === "INTERNAL"` (so the default redirect after login is `/orders/order-list-and-tracking`, per `app/routes/auth.tsx`).
  - A pending order exists in the list and at least 1 QR batch/bundle has been generated.
- **Severity scale:** Blocker / Major / Minor / Cosmetic.
- **Bug template:** Title — Preconditions — Steps — Expected — Actual — Severity — Evidence (screenshot + Network capture + console log).

---

## 1. Smoke / Entry Point

### TC-1.1 — Landing page resolves to login (logged out)
- **URL:** `https://joe-green-dev.ujiaplikasi.com/`
- **Pre:** New incognito window, no `auth-user` in localStorage.
- **Steps:** Open the URL.
- **Expected:** Redirect chain to `/auth` then `/auth/login`. Login form with "Welcome to JOE Green" title, email + password fields, "Forgot Password?" link, and "SIGN IN" button. Right-side auth illustration image loads (`/auth.jpeg`). Logo (`/logo.png`) renders top-left.
- **Likely source of truth:** `app/routes/auth._index.tsx` (clientLoader throws `redirect("/auth/login")`); `app/routes/auth.tsx` layout.

### TC-1.2 — Already-logged-in user redirected from `/auth/login`
- **Pre:** Valid `auth-user` in localStorage (perform TC-2.1 first, do not sign out).
- **Steps:** Navigate directly to `/auth/login`.
- **Expected:** Auto-redirect to `/orders/order-list-and-tracking` (INTERNAL role) or `/projects/order-history` (EXTERNAL role), per `app/routes/auth.tsx`.

### TC-1.3 — 404 fallback page
- **Pre:** Logged in.
- **Steps:** Navigate to a non-existent path like `/totally-not-a-page`.
- **Expected:** Renders the root `ErrorBoundary` showing "404 / The requested page could not be found." No crash; sidebar still rendered. (See `app/root.tsx`.)

### TC-1.4 — 403 page
- **Steps:** Visit `/403` (e.g., via deep link from a forbidden action).
- **Expected:** Ant Design `Result` with status `403`, subtitle "Sorry, you are not authorized to access this page." and a "Back Home" button that navigates to `/`.

---

## 2. Authentication (Login / Forgot / Reset / Logout)

### TC-2.1 — Happy-path login
- **URL:** `/auth/login`
- **Pre:** Logged out, valid account `admin@gmail.com` / `Password1!`.
- **Steps:** Enter email + password → click "SIGN IN".
- **Expected:**
  1. Network: `POST /v1/auth/login` returns 200; `localStorage` keys `token` and `auth-user` are set; `auth-user.permissionType === "INTERNAL"`.
  2. App auto-navigates to `/orders/order-list-and-tracking` (no project-context modal because `projectContextRequired` is false for admin).
  3. Sidebar and header are rendered; avatar defaults to `/default-avatar.png` (per `auth-provider.tsx`).
- **Source:** `app/routes/auth.login.tsx`, `app/providers/auth-provider.tsx`.

### TC-2.2 — Login form validation
- **Steps:**
  1. Click SIGN IN with both fields empty → expect inline errors: "Please enter your email!" and "Please enter your password!".
  2. Type `not-an-email` and a valid password → click SIGN IN → expect "Please enter a valid email!".
- **Expected:** No API call fires; submit button does not progress. (Rules defined inline in `auth.login.tsx`.)

### TC-2.3 — Wrong password
- **Steps:** Enter valid email + `WrongPass1!` → click SIGN IN.
- **Expected:** `POST /v1/auth/login` returns 401 (or 400). Ant `notification.error` "Login failed" with the server message (fallback: "Invalid email or password"). The form remains enabled; no redirect.
- **Source:** `auth-provider.tsx` `onError` handler.

### TC-2.4 — Login submit disabled during in-flight request
- **Steps:** After clicking SIGN IN, attempt to edit email/password.
- **Expected:** Both inputs and the button are disabled (`Form disabled={auth.isSubmitting}`); button shows the loading spinner. (See `auth.login.tsx`.)

### TC-2.5 — Forgot password (existing email)
- **URL:** `/auth/forgot-password`
- **Steps:** Enter `admin@gmail.com` → submit.
- **Expected:** `POST /v1/auth/forgot-password` returns 2xx; green toast "If the email exists, a reset link has been sent". (Per `auth.forgot-password.tsx`. Note the success message is intentionally vague — does not leak whether the email exists.)

### TC-2.6 — Forgot password (non-existent / malformed)
- **Steps:** Submit with `doesnotexist@x.com` or `abc`.
- **Expected:** For non-existent: same generic success toast (intentional). For malformed: inline email validation error, no API call.

### TC-2.7 — Reset password with valid token
- **URL:** `/auth/reset-password?token=<from-email>`
- **Pre:** Have a fresh reset token (use TC-2.5 to get one from the test inbox).
- **Steps:**
  1. Open the reset URL.
  2. Observe `GET /v1/auth/reset-password/verify?token=...` is fired and resolves OK.
  3. Enter new password and confirmation → submit.
- **Expected:** `POST /v1/auth/reset-password` returns 2xx → success notification → redirect to `/auth/login`. Login with the new password works.
- **Source:** `auth.reset-password.tsx`.

### TC-2.8 — Reset password with invalid / expired token
- **URL:** `/auth/reset-password?token=invalid-or-used`
- **Steps:** Open the URL.
- **Expected:** `GET .../verify` errors → red banner "This password reset link is invalid or has expired. Please request a new reset link to continue." with a "Back to Login" button. The form is hidden.

### TC-2.9 — Logout clears session
- **Pre:** Logged in.
- **Steps:** Open the user menu in the header → click "Logout".
- **Expected:** `localStorage` keys `token` and `auth-user` are removed; user redirected to `/auth/login`. (`auth-provider.tsx` `signout`.)
- **Network:** Verify no sensitive data remains in the DOM (no avatar URL bleed, no cached list responses visible in the next tab).

### TC-2.10 — 401 auto-redirect
- **Pre:** Logged in, then in DevTools Application tab manually delete only the `token` value (leave `auth-user`).
- **Steps:** Trigger any authenticated request (e.g., open Orders page).
- **Expected:** The axios response interceptor detects 401, clears `token` + `auth-user`, and forces a hard `window.location.href = "/auth/login"`. (See `app/api/client.ts` interceptor.)

### TC-2.11 — Persistent login across reload
- **Pre:** Logged in.
- **Steps:** Hard refresh.
- **Expected:** App rehydrates from `localStorage.auth-user` (`getUser()`), no re-login required, no flicker to login screen. (`auth-provider.tsx` initial `useState` reads from storage.)

---

## 3. Dashboard Shell (Sidebar / Header / Project Context)

### TC-3.1 — Sidebar items visible for INTERNAL role
- **Pre:** Logged in as admin.
- **Steps:** Open `/`.
- **Expected:** Sidebar shows all major menu groups: Dashboard, Orders, Inventories, Master Data, Customers, Products, Truck Management, QR Generator, Blackout Dates, Replacement Claim, Reports, User Guides, User Management, System Settings. Items the user lacks permission for are hidden by `<Can>`.
- **Source:** `app/routes/_dashboard/sidebar.tsx`; `app/lib/permission.tsx`.

### TC-3.2 — Sidebar collapse
- **Steps:** Click the collapse toggle in the header.
- **Expected:** Sidebar width transitions to ~80px; icons remain visible; layout's left padding updates (per `SIDEBAR_WIDTH` constant). Reload — collapsed state is **not** persisted (in-memory only) — confirm.

### TC-3.3 — Sidebar item permission gating
- **Pre:** Use a test user with restricted role (if available) OR open dev tools and edit `auth-user.permissions` array to a subset, then reload.
- **Steps:** Click a hidden module URL directly (e.g., `/system-settings`).
- **Expected:** `<RequireAuth>` + `<Can>` either redirects to `/403` or hides the route's content. (Sanity-check that direct URL access is not possible.)

### TC-3.4 — Header project selector
- **Pre:** User belongs to multiple projects.
- **Steps:** Open the project dropdown, pick another project.
- **Expected:** Project context is updated in `ProjectProvider`; URL deep-link param changes if `useProjectDeepLinkParam` is engaged. (Source: `app/providers/project-provider.tsx`, `app/hooks/use-project-deep-link-param.ts`.)
- **Variants:** Pick a project → reload → verify the same project is re-selected.

### TC-3.5 — Header user menu
- **Steps:** Click avatar/menu in top-right.
- **Expected:** Shows user name, email, and "Logout" action; possibly a profile link (verify behavior).

### TC-3.6 — Active route highlight
- **Steps:** Navigate to each top-level module.
- **Expected:** Sidebar item is highlighted/expanded for the active route; breadcrumb at the top of the content area reflects the path. (Source: `app/components/breadcrumb.tsx`, `app/components/page-title.tsx`.)

---

## 4. Orders — List / Detail / Lifecycle

### TC-4.1 — Order list loads
- **URL:** `/orders/order-list-and-tracking`
- **Pre:** At least 1 order in the DB.
- **Steps:** Open the page.
- **Expected:** Table renders with columns matching the spec; pagination works; per-page selector present; sort indicators on sortable columns; filter chips available.

### TC-4.2 — Filter & search
- **Steps:** Apply status filter, date range, and free-text search; clear filters.
- **Expected:** Network fires the expected query (e.g., `GET /v1/orders?...`); table updates; URL is updated with filter state (if implemented).
- **Source:** `app/queries/orders.ts`.

### TC-4.3 — Open an order detail
- **Steps:** Click an order row.
- **Expected:** Routes to the order detail page (`_dashboard.orders.order-list-and-tracking.$id`); shows order header, line items, status timeline, and any customer/project info.

### TC-4.4 — Status badge color and label
- **Steps:** Visually inspect rows.
- **Expected:** Status values are mapped via `display-order-status.tsx`; verify all known statuses (e.g., PENDING, IN_PRODUCTION, DELIVERED, CANCELLED) render with correct label + color.

### TC-4.5 — Cancel order (allowed transition)
- **Pre:** Order is in a cancellable status (e.g., PENDING).
- **Steps:** Click "Cancel Order" → confirm in modal.
- **Expected:** `confirm-action.tsx` modal asks for confirmation; on confirm, `POST /v1/orders/{id}/cancel` (or appropriate SDK call) returns 2xx; row status updates; success toast. (Source: `app/components/cancel-order-button.tsx`.)
- **Negative:** Click cancel twice quickly → only one API call (button disabled during in-flight).

### TC-4.6 — Cancel order (not allowed transition)
- **Pre:** Order is in DELIVERED status.
- **Steps:** Open the order detail; the Cancel button should not be visible or should be disabled.
- **Expected:** Button hidden or disabled with tooltip explaining why (verify by status machine).

### TC-4.7 — Truck split (create + edit) — covered by existing `docs/order-truck-split-browser-test.md`
- **Steps:** Cross-check the truck-split manual in `docs/order-truck-split-browser-test.md`; do **not** duplicate it here. Execute it end-to-end as part of this round.

### TC-4.8 — Order replacement claim
- **URL:** `/orders/replacement-claim` (or whatever the live path is)
- **Steps:** Open a delivered order → click "Replacement Claim" → fill reason (reasons from `replacement-claim-reasons.ts`) → submit.
- **Expected:** New claim is created; status flips; success notification; evidence file (if uploaded) appears in claim detail.
- **Source:** `app/queries/order-replacement.ts`, `app/lib/replacement-claim-reasons.ts`.

### TC-4.9 — Order status persistence after refresh
- **Pre:** Recently changed order status.
- **Steps:** Hard refresh.
- **Expected:** Status, comments, and timeline are preserved; no client-side state leakage.

---

## 5. Inventories — Stock Management / Adjustment / Broken Product

### TC-5.1 — Stock management list
- **URL:** `/inventories/stock-management`
- **Pre:** At least 1 product with stock.
- **Steps:** Open the page.
- **Expected:** Table grouped by product; current quantity, unit, and last movement shown; filters work; pagination present. (Source: `app/queries/stock-management.ts`.)

### TC-5.2 — Stock movement history
- **URL:** `/inventories/stock-management/{productId}`
- **Steps:** Open a product's stock detail.
- **Expected:** Movement timeline (in/out) with reasons; CSV export if available.

### TC-5.3 — Stock adjustment
- **URL:** `/inventories/adjustment`
- **Steps:** Create a new adjustment: pick product, enter qty delta, select reason (reasons from `replacement-claim-reasons.ts` or dedicated list), optional remark, submit.
- **Expected:** New adjustment row appears; product stock updates accordingly; success toast. (Source: `app/queries/adjustments.ts`.)
- **Negative:** Submit with qty = 0 → expect validation error; with missing reason → expect required error.

### TC-5.4 — Adjustment detail / audit
- **URL:** `/inventories/adjustment/{id}`
- **Steps:** Open a recent adjustment.
- **Expected:** Read-only view with who/when/qty/reason; cannot be edited after creation.

### TC-5.5 — Broken product report
- **URL:** `/inventories/broken-product`
- **Steps:** Report a broken product: select product, qty, reason, optional photo upload via `upload-form-item.tsx`, submit.
- **Expected:** `POST` (likely `POST /v1/stock-movement` or `POST /v1/broken-product`); file uploads to the upload endpoint and returns a URL bound to the report. Stock decreases; row shows up in the list.
- **Source:** `app/queries/broken-product.ts`, `app/queries/stock-movement.ts`.

### TC-5.6 — Upload validation
- **Steps:** Try uploading a >10 MB file or a non-image file.
- **Expected:** Inline error "File too large" / "Unsupported file type" (verify exact messages from `upload-form-item.tsx`).

---

## 6. Inventories — QR Generator

### TC-6.1 — QR list loads
- **URL:** `/inventories/qr-generator`
- **Steps:** Open the page.
- **Expected:** Table of QR batches with columns: batch code, product, qty, generated by, generated at, status; filter component (`qr-list-filter.tsx`) present.
- **Source:** `app/routes/_dashboard.inventories.qr-generator._index.tsx`, `app/queries/qr-batches.ts`.

### TC-6.2 — Filter by product / date / status
- **Steps:** Apply each filter individually and combined.
- **Expected:** Table updates; URL reflects filter state if applicable.

### TC-6.3 — Create QR batch
- **URL:** `/inventories/qr-generator/add`
- **Steps:** Select product, enter qty, submit.
- **Expected:** New batch created with auto-generated code; redirect to batch detail (`/inventories/qr-generator/{id}`); bundles list visible.

### TC-6.4 — QR bundle generation & print
- **URL:** `/inventories/qr-generator/{id}`
- **Steps:** Click "Generate Bundles" (if not auto-generated).
- **Expected:** Bundles created; each bundle shows generated QR code (image or canvas); "Print" action opens a printable view (`generated-bundle-card.tsx`).
- **Print preview sanity:** Open in print preview → QR codes are crisp, no antd chrome, page sized for A4.

### TC-6.5 — QR scanner
- **URL:** `/inventories/qr-generator` (camera icon)
- **Steps:** Click scanner → grant camera → point at a real QR from the printed bundle.
- **Expected:** Scanner (`@yudiel/react-qr-scanner`) detects the QR; result auto-fills the search/bundle-lookup field; success toast with bundle info.
- **Negative:** Deny camera permission → expect graceful error message (not a silent failure).

### TC-6.6 — Download QR PDF
- **Steps:** Click "Download PDF" on a batch or bundle.
- **Expected:** Triggers PDF generation (`app/lib/pdf.ts`) and downloads a file. Open the file → QR codes are present and scannable.

---

## 7. Master Data — Customers / Products / Users

### TC-7.1 — Customer list & search
- **URL:** `/master-data/customer-management`
- **Steps:** Search, paginate, sort.
- **Expected:** Results update; clicking a row opens the customer detail. (Source: `app/queries/customers.ts`.)

### TC-7.2 — Create customer
- **URL:** `/master-data/customer-management/add`
- **Steps:** Fill required fields (name, source, contact, address) → submit.
- **Expected:** `POST /v1/customers` succeeds; redirect to detail page; new customer visible in list.

### TC-7.3 — Edit customer — "Allow Edit" toggle
- **Steps:** Open an existing customer → click Edit; observe `allow-customer-edit-button.tsx`; save.
- **Expected:** The toggle controls whether external users can self-edit their profile; flipping it persists and the UI reflects the new state.

### TC-7.4 — Add user under a customer
- **URL:** `/master-data/customer-management/{customerId}/users/add`
- **Steps:** Add a new portal user with email + role; submit.
- **Expected:** User created; visible in `/master-data/customer-management/{customerId}/users`.

### TC-7.5 — Edit user
- **URL:** `/master-data/customer-management/{customerId}/users/{userId}/edit`
- **Steps:** Update name/role; submit.
- **Expected:** Changes persist; the user can re-login with the same email and the new state is reflected.

### TC-7.6 — Product list & detail
- **URL:** `/master-data/product`
- **Steps:** Open a product → verify all specs (dimensions, weight, density, source from `product-source.ts`).
- **Expected:** Specs render; weight uses the formatting from `order-weight.ts`.

### TC-7.7 — Create / edit product
- **URL:** `/master-data/product/add` and `/master-data/product/{id}/edit`
- **Steps:** Fill required fields, save.
- **Expected:** New product appears in list; editing does not break existing orders referencing it (regression check via TC-4.3).

### TC-7.8 — Master data "index" landing
- **URL:** `/master-data`
- **Steps:** Open the page.
- **Expected:** Lists the available master-data modules (Customers, Products, etc.) as cards/links; respects permission gating.

---

## 8. Trucks, Blackout, Reports

### TC-8.1 — Truck management list / create / edit
- **URL:** `/trucks` (verify exact path)
- **Steps:** CRUD a truck record.
- **Expected:** Standard table/form behavior; tolerance setting (per `truck-tolerance.ts`) is editable.

### TC-8.2 — Blackout dates
- **URL:** `/blackout` (verify exact path)
- **Steps:** Add a blackout window (start, end, reason), submit; verify on order creation that the date is blocked.
- **Expected:** CRUD works; order creation date picker disables blacked-out days.
- **Source:** `app/queries/blackout.ts`.

### TC-8.3 — Reports landing
- **URL:** `/reports`
- **Steps:** Open each report type (order summary, production, replacement, customer revenue).
- **Expected:** Charts render (Chart.js via `chartRegister.ts`); date range filters work; CSV export available if applicable.
- **Source:** `app/queries/reports.ts`.

### TC-8.4 — Chart rendering regression
- **Steps:** Open Reports → switch between doughnut, bar, line chart pages.
- **Expected:** No console errors about "category scale" or "linear scale"; data labels plugin (if enabled) renders correctly. (Source: `app/lib/chartRegister.ts`.)

### TC-8.5 — Blackout affects delivery planning
- **Steps:** In Order create/edit, pick a date that overlaps a blackout window.
- **Expected:** Either a soft warning or hard block (verify from spec); if soft, a tooltip explains the restriction.

---

## 9. BC Integration (Business Central) — Smoke

### TC-9.1 — BC sync trigger
- **URL:** TBD (look in `_dashboard.bc-integration` if present)
- **Steps:** Trigger sync → wait → verify success.
- **Expected:** Sync completes; failure shows a recoverable error message.
- **Source:** `app/queries/bc-integration.ts`, `app/lib/bc-production-order-create-status.ts`.

### TC-9.2 — BC failure handling
- **Steps:** Disconnect network mid-sync (or use mock endpoint) → observe error UI.
- **Expected:** Toast or banner with retry; no silent hang.

---

## 10. User Management / Roles / System Settings

### TC-10.1 — User list
- **URL:** `/users` (verify exact path)
- **Steps:** Open the page.
- **Expected:** List of users with role badge; search & filter work.
- **Source:** `app/queries/users.ts`, `app/queries/roles.ts`, `app/queries/permissions.ts`.

### TC-10.2 — Create user / assign role
- **Steps:** Create a user with INTERNAL role; assign permissions.
- **Expected:** User can log in with their credentials; permission gating updates immediately.

### TC-10.3 — Role CRUD
- **Steps:** Create a new role with a permission set; assign to a user; verify gating.
- **Expected:** New role appears in user-edit dropdown; permission list is consistent.

### TC-10.4 — System settings
- **URL:** `/system-settings` (verify)
- **Steps:** Open and change a setting (e.g., default tolerance, branding text).
- **Expected:** Change persists and is reflected across the app on reload.
- **Source:** `app/queries/system-setting.tsx`.

---

## 11. Notifications

### TC-11.1 — Bell badge count
- **URL:** Header (top-right)
- **Steps:** Trigger an action that creates a notification (e.g., a status change by another user).
- **Expected:** Unread count badge increments; clicking the bell opens a list; clicking an item marks it read.
- **Source:** `app/queries/notification.ts`.

### TC-11.2 — Mark all read
- **Steps:** Click "Mark all as read".
- **Expected:** Badge clears; list visually updates.

---

## 12. Cross-cutting — UI/UX, Performance, Security

### TC-12.1 — 401 burst test
- **Steps:** Manually invalidate the token in `localStorage`; navigate through several pages rapidly.
- **Expected:** Exactly one hard redirect to `/auth/login`; no in-app data shown from prior session; no console errors leak PII.

### TC-12.2 — Network error handling
- **Steps:** In DevTools, throttle to "Offline"; perform an action.
- **Expected:** Toast or inline error "Network error / Please try again" — no white screen, no unhandled promise rejection.

### TC-12.3 — Permission denial for direct URL
- **Steps:** Log in as a restricted user; navigate to a forbidden URL.
- **Expected:** 403 page or auto-redirect; never the page content.

### TC-12.4 — XSS sanity
- **Steps:** Try entering `<img src=x onerror=alert(1)>` in any free-text field (customer name, order remark, etc.); save; reload.
- **Expected:** Escaped output, no alert. (React's default escaping; verify no `dangerouslySetInnerHTML` usage on the affected fields.)

### TC-12.5 — Responsive layout
- **Steps:** Resize to 1280×800, 1024×768, 768×1024.
- **Expected:** Sidebar collapses or becomes off-canvas; tables scroll horizontally; no horizontal page scrollbar on mobile widths.

### TC-12.6 — Date/time zone handling
- **Steps:** Set OS time zone to a non-default zone; create an order with a delivery date; verify the date displayed matches the input (dayjs config in `app/lib/dayjs.tsx`).

### TC-12.7 — Image upload + preview
- **Steps:** Upload a profile/avatar file larger than the allowed size; upload a PDF in an image-only field.
- **Expected:** Inline validation; no 500 from the API.

### TC-12.8 — PDF generation regression
- **Steps:** Generate a QR PDF and an order PDF.
- **Expected:** Both download successfully; layout is not broken by long content; Thai/English characters render (if applicable — verify font).

### TC-12.9 — Accessibility smoke
- **Steps:** Tab through login form; ensure focus rings visible; press Enter on the submit button to submit.
- **Expected:** All inputs focusable in order; errors announced via aria-live or visible association.

### TC-12.10 — Console hygiene
- **Steps:** Walk through all top-level modules.
- **Expected:** No "Warning: Each child in a list should have a unique key" / no unhandled promise rejections / no failed asset loads. (Watch console throughout the run.)

### TC-12.11 — Caching stale data
- **Steps:** Log in as user A; create an order; log out; log in as user B; visit the same list.
- **Expected:** No user-A data leaks; query keys correctly scope by user/project.

---

## 13. API Contract (Blackbox via Network Tab)

For each major call, capture status, request payload, and response shape on the Network tab and compare with the SDK types in `app/sdk/model`.

- `POST /v1/auth/login` — status 200, response.data.data.accessToken + user.
- `POST /v1/auth/forgot-password` — 2xx regardless of email existence.
- `GET /v1/auth/reset-password/verify?token=...` — 200 for valid token, 4xx for invalid.
- `POST /v1/auth/reset-password` — 2xx on success.
- `GET /v1/permissions/me?view=flat` — 200 with role + flat permission list.
- `GET /v1/orders?...` — paginated list.
- `POST /v1/orders/{id}/cancel` — 200/204.
- `GET /v1/customers` / `POST /v1/customers` / `PATCH /v1/customers/{id}`.
- `GET /v1/products` / `POST /v1/products`.
- `GET /v1/qr-batches` / `POST /v1/qr-batches` / `GET /v1/qr-batches/{id}`.
- `GET /v1/qr-bundles` / `POST /v1/qr-bundles/generate`.
- `GET /v1/stock-movements` / `POST /v1/stock-movements`.
- `GET /v1/reports/...` (whatever the report types are).
- `GET /v1/trucks` / `POST /v1/trucks`.
- `GET /v1/blackouts` / `POST /v1/blackouts`.
- `GET /v1/notifications` / `POST /v1/notifications/read-all`.

A 5xx response from any of the above with a non-handled error path is a **Major** bug.

---

## 14. Bug Reporting — Quick Severity Guide

| Severity | Definition |
|---|---|
| Blocker | Cannot log in; data loss; data corruption; critical feature fully unusable. |
| Major | Feature partially broken with workaround; incorrect data shown; auth bypass; 500 on a primary flow. |
| Minor | Cosmetic / typo / inconsistent label; recovery is straightforward. |
| Cosmetic | Spacing, color, animation; no functional impact. |

For every logged bug, include:
1. The exact step number from the TC.
2. A screenshot of the issue.
3. The Network panel capture (HAR or screenshot) of the failing call.
4. The console log excerpt.
5. The `localStorage` snapshot (Keys panel) when relevant.

---

## 15. Sign-off Checklist

- [ ] All 1.x entry-point tests pass.
- [ ] All 2.x auth tests pass, including 401 auto-redirect.
- [ ] All 4.x order tests pass, including truck-split (`docs/order-truck-split-browser-test.md`).
- [ ] All 5.x inventory tests pass; upload validation verified.
- [ ] All 6.x QR tests pass; scanner + PDF download work.
- [ ] All 7.x master-data CRUD tests pass.
- [ ] All 8.x truck / blackout / reports tests pass.
- [ ] All 12.x cross-cutting tests pass; no console errors.
- [ ] No Blocker or open Major bugs.

If any of the above fail, log a bug and pause the run before continuing.

