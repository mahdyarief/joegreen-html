# My Profile

> **Owner decision 2026-11-30: wire to mock data.** Do not show the hard-coded `contactInfo`. Add `js/api/profile.js` (key `profile`): `get()` → the logged-in user's record from `js/mock/users.js` (by `auth.user.id`) without `password`, shape `{ fullName, email, avatar, company, phone, address, postalCode, landmark }`. The foundation mock users already carry these fields. Missing value → "-". Loading: `animate-pulse` placeholder; error → toast.

| | |
|---|---|
| Menu path | `/settings/profile` (route only — not in sidebar; the sidebar entry is commented out at `fe-feat-166/app/routes/_dashboard/sidebar.tsx:137`) |
| Visible to | INTERNAL and EXTERNAL (any logged-in user) |
| Permission | none (no `withPermission` in `route.tsx`) |
| Work package | WP-0 (listed in PLAN.md §6 WP-0 "Pages") |
| Depends on | `pageTitle` only |
| Size | 126 LOC, complexity Low |
| Status | Implemented with mock API; browser QA pending |

Source root: `fe-feat-166/app/routes/_dashboard.settings.profile/`.

## Routes
| Hash path | Page file to create | Source | Permission |
|---|---|---|---|
| `/settings/profile` | `js/pages/settings/profile.js` | `route.tsx`, `profile-card.tsx` | none (auth only) |

Register in `js/routes.js` with `layout: "dashboard"` and no `permission`.

## Screens

### `/settings/profile`
- `document.title = "My Profile | JOE Green"` (Meta title `My Profile`, `route.tsx:8-11`; Meta description differs from page description — irrelevant here).
- `pageTitle({ title: "My Profile", description: "Manage your personal details and keep your information up to date." })` (`route.tsx:12-15`). No actions, no back link.

Body (`profile-card.tsx:18-101`), single centered column:
1. Header block (centered, `p-8`): avatar 100px in a ring (`border-2` primary, `p-[3px]`, rounded-full) → use `assets/avatar` image or initials; name as `h2` bold; email below `text-lg text-muted-foreground`.
2. Divider (`<hr>` / `border-t`).
3. Details grid, 2 columns (`span=12` each, also on mobile in source → use `grid sm:grid-cols-2` so it stacks at 390px), `gap-x-8`. Each cell: label (`text-muted-foreground text-sm`), value (`mt-1 font-semibold text-lg`), divider under it. Order:

| Label (exact) | Value |
|---|---|
| NAME | name |
| COMPANY | company |
| PHONE | phone |
| EMAIL | email (`break-all`) |
| ADDRESS | address |
| POSTAL CODE | postalCode |
| OTHER DETAILS (E.G BLOCK / UNIT NO., LANDMARKS) | landmark |

No forms, no edit, no buttons, no loading/empty/error states.

## Data (mock API)
- Source calls: none. `useAuth()` is called but `user` is unused (`profile-card.tsx:16`); every value comes from a hard-coded `contactInfo` object (`:7-15`):
  `name "Alexander Supertramp"`, `phone "0412 345 678"`, `address "Maxwell House 20 Maxwell Road #12–05"`, `landmark "Near City Hall"`, `company "GreenLeaf Organics"`, `email "Alexandersupertramp@gmail.com"`, `postalCode "314955"`.
- No `js/api` / `js/mock` file needed. Recommended: read `auth.user` (from `js/auth.js`) for `name`, `email`, company if present, and fall back to the hard-coded values above for fields the session does not have. Choose one and state it in the page header comment.

## Business logic to port
None.

## Basecoat mapping notes
- AntD `Avatar` → `img.rounded-full size-[100px]` (or `.avatar` if Basecoat ships it); AntD `Divider` → `<hr class="border-t my-6">`; `Typography.Title level=2` → `h2.text-3xl.font-bold`.

## Acceptance checklist
- [ ] `#/settings/profile` opens for both admin and customer accounts; not shown in sidebar.
- [ ] Title/description exact; 7 labels in the listed order with exact text.
- [ ] Grid stacks to 1 column at 390px without horizontal scroll.
- [ ] Is it reachable from the header user menu? Source header has no profile link (only commented sidebar item) — do not add one unless the owner asks.

## Out of scope / deviations / open questions
- Owner decision 2026-11-30: shows the logged-in user's mock record (see the note at the top), not dummy data.
- The header block uses `text-white` in source (`profile-card.tsx:20`) but title text is dark through AntD Title; ignore `text-white`.
