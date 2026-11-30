# Auth (Login, Forgot Password, Reset Password, Select Project)

> **Owner decision 2026-11-30: no Select Project modal.** After a customer logs in, the first project is selected automatically (already done by `dashboard-layout.js`); the header dropdown switches projects. Skip the "Select-project modal" items, the `Select Project modal` section, and its checklist line below. Build only: reset password + the remaining login/forgot gaps.

| | |
|---|---|
| Menu path | `/auth/login`, `/auth/forgot-password`, `/auth/reset-password?token=…` (auth layout, no sidebar) |
| Visible to | guests only (logged-in users are redirected to `auth.home()`, `fe-feat-166/app/routes/auth.tsx:4-13`; fe-html `router.js` already does this) |
| Permission | none |
| Work package | WP-0 (PLAN.md lists `auth/reset-password.js`); login/forgot fixes are small foundation follow-ups |
| Depends on | `lib/form.js`, `toast`, WP-0 `components/modal.js` (select-project modal) |
| Size | 412 LOC source (login 110, forgot 107, reset 195) + `components/modal-select-project.tsx` 112; complexity Low-Med |
| Status | Login, Forgot and Reset implemented; first project auto-selected by owner decision; browser QA pending |

## Routes
| Hash path | Page file | Source | Permission |
|---|---|---|---|
| `/auth` | redirect → `/auth/login` | `auth._index.tsx:3-5` | – |
| `/auth/login` | `js/pages/auth/login.js` (exists, edit) | `auth.login.tsx` | – |
| `/auth/forgot-password` | `js/pages/auth/forgot-password.js` (exists, edit) | `auth.forgot-password.tsx` | – |
| `/auth/reset-password` | `js/pages/auth/reset-password.js` (new; register `layout: "auth"`) | `auth.reset-password.tsx` | – |

`/auth` alone currently falls to the router 404 → add `{ path: "/auth", layout: "auth", page: … }` whose page calls `navigate("/auth/login", { replace: true })`, or skip (low value; note it).

## Screens

### Login (`auth.login.tsx`) — gaps vs `fe-html/js/pages/auth/login.js`
Copy, fields, validation messages and `Login failed` toast already match (`auth.login.tsx:45-95`). Gaps:
1. **Select-project modal after login** (`:22-29`, `:98-105`). Source shows `ModalSelectProject` when the login response has `context.projectContextRequired` (backend: customer with no active project, `backend-feat-166/src/usecases/auth/GetProfileUseCase.ts:91-92`). fe-html auto-selects the first project instead (PLAN.md §8 deviation). To close the gap:
   - After `api.auth.login` succeeds and `user.permissionType === "EXTERNAL"` and no `auth.activeProjectId` → open the modal instead of navigating; on success `auth.setProject(id)`, `resetLayout()`, `navigate(auth.home(), { replace: true })`.
   - Remove/keep the §8 deviation line accordingly (PLAN.md is foundation-owned → add to "Requests to foundation").
2. Redirect target: source returns to `location.state.from` (page that bounced to login) or `/`; fe-html always goes to `auth.home()`. Optional: router could pass `?from=`; skip unless cheap.
3. Error fallback message: source `"Invalid email or password"` when server has no message — fe-html mock already uses that text.
4. Mock hint line (`Mock: admin@… password`) is fe-html-only — keep (dev aid) but mark in comment.

### Select Project modal (`components/modal-select-project.tsx`)
- `dialog.dialog` via `openModal({ title: "Select Project", … })`.
- Loads profile (`queries.users.profile()` → `{ projects: [{ id, name, code }], activeProject }`) when opened; spinner while pending.
- Body: vertical radio list (gap 16). Each option is a bordered card `px-4 py-6 rounded-xl text-lg`, checked → `border-primary shadow-sm`; label `` `${name} ` `` bold + `` `(${code})` `` muted (`:91-104`). Preselect `activeProject.id` if any.
- Footer: `Cancel` (hidden when no active project) + `Confirm` (primary; disabled until a project is selected; loading while saving).
- When there is no active project the dialog is **not dismissible**: no close X, backdrop click and Esc do nothing (`:43`, `:56-57`) → cancel `cancel` event on `dialog`.
- Confirm → `POST /v1/auth/set-context { ProjectId }` → on success call `onSuccess` (navigate home).
- Same modal is reusable by the header project switch, but fe-html header uses a dropdown already — do not change it.

### Forgot Password (`auth.forgot-password.tsx`) — gaps vs `fe-html/js/pages/auth/forgot-password.js`
| Item | Source (exact) | fe-html now |
|---|---|---|
| Heading | `Forgot your password?` (left-aligned) | `Forgot Password` (centered) |
| Description | `Enter the email address associated with your account and we will send you a link to reset your password.` | `Enter your email and we will send you a reset link.` |
| Submit | `SEND LINK` (`mt-14`, loading while pending) | `SEND RESET LINK` |
| Back | full-width secondary button `BACK TO LOGIN` → `/auth/login` replace (`:90-99`) | text link `Back to login` |
| Success | toast success title `If the email exists, a reset link has been sent` (no description), **stays on page** (`:48-52`) | toast `Check your email` + navigates to login |
| Error | toast error with server message ?? `Unable to send reset link` | none |
| API | `POST /v1/auth/forgot-password { email }` | inline timeout |
Field label/placeholder/messages already match. Add `api.auth.forgotPassword({ email })` → `delay({ ok: true })` (always succeeds, enumeration-safe).

### Reset Password (`auth.reset-password.tsx`, new page)
`document.title = "Reset Password | JOE Green"`. Read `token` from `query`.

States:
1. **No token, or verify failed** (`:42-73`): red alert box (`bg-destructive/10`, alert icon, rounded-lg, border) text `This password reset link is invalid or has expired. Please request a new reset link to continue.`; button `REQUEST NEW LINK` (primary, full width, `mt-14`) → `/auth/forgot-password` replace; button `BACK TO LOGIN` (secondary, full width, `mt-6`) → `/auth/login` replace.
2. **Verifying** (token present, pending, `:76-83`): centered spinner + `Please wait while we verify your password reset link.`
3. **Valid** (`:84-187`): heading `Reset your password`, description `Enter your new password to reset your account!`, form:

| Label | name | type | Required msg | Other validation (exact) | Placeholder |
|---|---|---|---|---|---|
| New Password | `newPassword` | password | `Please enter your new password!` | min 8 → `Password must be at least 8 characters`; regex `/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/` → `Password must include uppercase, lowercase, number, and special character` | `Enter your new password` |
| Confirm New Password | `confirmPassword` | password | `Please confirm your password!` | must equal newPassword → `The two passwords do not match` (re-validate when newPassword changes) | `Confirm your new password` |

   Submit `RESET PASSWORD` (full width, `mt-14`; loading while pending; disabled after success).
   - Success → toast success `Your password has been reset successfully. Please sign in using your new password.` → `navigate("/auth/login", { replace: true })`.
   - Error → toast error server message ?? `This reset link is invalid or has expired. Please request a new password reset.`

`lib/form.js validate()` supports one `data-invalid` message per input. For the two password rules and the match rule, set `input.setCustomValidity(msg)` before `validate(form)` (it falls back to `validationMessage`) and clear it on `input`. Do not edit `lib/form.js`.

## Data (mock API)
Source calls: `auth.v1AuthLoginPost`, `auth.v1AuthForgotPasswordPost({ email })`, `auth.v1AuthResetPasswordVerifyGet({ token })`, `auth.v1AuthResetPasswordPost({ token, newPassword, confirmPassword })`, `users.profile()`, `auth.v1AuthSetContextPost({ ProjectId })`.

`js/api/auth.js` (foundation file — additions only):
- `forgotPassword({ email })` → `{ ok: true }`
- `verifyResetToken(token)` → `{ valid: true }` for token `valid-token`, else `fail("Invalid or expired token")`
- `resetPassword({ token, newPassword, confirmPassword })` → `{ ok: true }` (mock: update matching user's password is optional)
- `login` response: add `context: { projectContextRequired }` = EXTERNAL && no active project, or compute it in the page.
Project list for the modal: reuse `api.projects.listMine(user)`; mock `projects` rows need a `code` field (e.g. `PRJ-001`) — add to `mock/projects.js` (request to foundation).

## Business logic to port
- Password regex + rules (above), inline in `reset-password.js`.

## Basecoat mapping notes
- `Input.Password` → `input type=password` (optional eye toggle not required; source AntD shows one by default — add a `.btn data-size=icon-sm` toggle only if trivial).
- `Radio` card list → `label.flex.border.rounded-xl.px-4.py-6 > input[type=radio]` with `has-[:checked]:border-primary`.
- Non-dismissible `dialog`: listen `cancel` → `e.preventDefault()`.

## Acceptance checklist
- [ ] `#/auth/reset-password` (no token) → invalid-link box + both buttons navigate correctly.
- [ ] `?token=valid-token` → spinner text then form; `?token=bad` → invalid box.
- [ ] Each of the 5 password messages appears under the right field; mismatch updates when either field changes.
- [ ] Success toast copy exact, redirect to login, button disabled after success.
- [ ] Forgot password: new heading/description/button copy; success toast text exact; stays on page; BACK TO LOGIN button.
- [ ] ~~(not built, owner decision)~~ Customer login with no active project → `Select Project` modal, cannot close, Confirm disabled until selection, then lands on `/projects/order-history`. Admin login unaffected.
- [ ] Logged-in user opening any `/auth/*` is redirected home.

## Out of scope / deviations / open questions
- Real token verification and email sending cannot be mocked; fixed mock token `valid-token`.
- `location.state.from` return-to redirect not ported unless router gains `?from=`.
- Auth layout image/logo already ported in `layouts/auth-layout.js`; source `bg-neutral-100` page backdrop + `max-w-desktop` container — verify visually only.
- Owner decision 2026-11-30: keep auto-selecting the first project (PLAN.md §8). The modal is not built.
