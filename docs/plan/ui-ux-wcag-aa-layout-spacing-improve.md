# UI/UX Layout & Spacing — WCAG AA Improvement Plan

**Target:** `fe-html` (live at `https://mahdyarief.github.io/joegreen-html/`)
**Based on:** `docs/plan/ui-ux-wcag-aa-layout-spacing-audit.md`
**Date:** 2026-11-30

---

## Priority order

| Order | Priority | What | Why first |
|-------|----------|------|-----------|
| 1 | P1 | Add `:focus-visible` ring to `css/theme.css` | Single file change, no JS, fixes keyboard accessibility if Basecoat CDN fails — highest impact |
| 2 | P1 | Add `scroll-padding-top: 80px` to global CSS | Single rule, fixes focus/anchor obscuration behind sticky header |
| 3 | P1 | Add `data-breakpoint="768"` to sidebar + verify mobile behavior | Prevents confusion, enables explicit control |
| 4 | P2 | Increase pagination button target size | Fixes borderline SC 2.5.8 compliance |
| 5 | P2 | Verify/adjust icon-sm button sizes | Fixes borderline SC 2.5.8 compliance |
| 6 | P3 | Add intermediate gap values + reduce auth page gaps on mobile | Better spacing granularity, less whitespace on mobile |
| 7 | P3 | Remove hardcoded `aria-hidden="false"` from `aside.sidebar` | Clean HTML, not overridden by JS |

---

## 1. Add project-owned `:focus-visible` ring (P1)

**File:** `css/theme.css` (or `css/global.css` if exists — check what the project uses)

**Current state:** No `:focus-visible` rules in the project. Focus visibility depends entirely on Basecoat CDN. If the CDN fails to load (network error, CDN downtime), keyboard users see no focus ring on any element.

**Fix:** Add a project-owned focus ring as a fallback:

```css
/* Focus visible ring — always available, even if Basecoat CDN fails */
:focus-visible {
  outline: 2px solid var(--tw-ring-color, #3bb047);
  outline-offset: 2px;
}

/* Component-specific overrides where Basecoat already provides focus styles */
/* These prevent double rings when Basecoat loads */
.sidebar :focus-visible,
.dropdown-menu :focus-visible,
.popover :focus-visible,
.modal :focus-visible {
  outline-offset: 2px;
}

/* For buttons specifically */
.btn:focus-visible {
  outline: 2px solid var(--tw-ring-color, #3bb047);
  outline-offset: 2px;
}
```

**Why `#3bb047` (primary green)?** It's the project's primary color and provides good visibility against both light and dark backgrounds (though on dark backgrounds, consider using `var(--color-ring)` or a lighter shade).

**Alternative:** Use `--tw-ring-color` if Basecoat defines it, otherwise fall back to a neutral focus ring:

```css
:focus-visible {
  outline: 2px solid var(--tw-ring-color, #2563eb);
  outline-offset: 2px;
}
```

**Verification:**
- Tab through a dashboard page (after login) — verify every focusable element shows a visible ring.
- Disconnect Basecoat CDN (temporarily comment out the `<script>` tag in `index.html`) — verify focus ring still shows.

---

## 2. Add `scroll-padding-top` to prevent focus/anchor obscuration (P1)

**File:** `css/theme.css` (or equivalent global CSS)

**Current state:** Dashboard header is `sticky top-0 z-10 h-[76px]`. When an element receives focus or an anchor link is clicked, it may be positioned behind the sticky header, making it invisible to the user.

**Fix:** Add scroll-padding-top to the root:

```css
html {
  scroll-padding-top: 80px;
}
```

Use 80px (slightly more than the 76px header) to ensure content is fully visible below the header.

**Also add** `scroll-margin-top` to elements that are direct children of `<main>` and might be the first focusable element:

```css
main > * {
  scroll-margin-top: 80px;
}
```

This ensures that when focus lands on the first element in main (e.g., the first form input), it's positioned below the sticky header.

**Verification:**
- On a dashboard page (e.g., order list), tab to the first focusable element — verify it's not hidden behind the header.
- Click an anchor link (e.g., from sidebar) — verify the target content is visible below the header.

---

## 3. Add `data-breakpoint="768"` to sidebar + verify mobile behavior (P1)

**File:** `js/layouts/dashboard-layout.js`

**Current state:** The `aside.sidebar` element has no `data-breakpoint` attribute. Basecoat's sidebar JS uses a default breakpoint of 768px when `data-breakpoint` is absent. The sidebar works, but the breakpoint is implicit (hard to see/maintain).

**Fix:** Add explicit `data-breakpoint="768"` to the sidebar element:

```js
<aside class="sidebar border-0 bg-background p-2" data-side="left" aria-hidden="false" data-breakpoint="768">
```

**Also consider:** Add `data-initial-mobile-open="false"` explicitly (though it's the default):

```js
<aside class="sidebar border-0 bg-background p-2" data-side="left" aria-hidden="false" data-breakpoint="768" data-initial-mobile-open="false">
```

**Remove** the hardcoded `aria-hidden="false"` — let Basecoat manage it. The initial value on mobile will be `aria-hidden="true"` (since `data-initial-mobile-open="false"`), which is correct. On desktop, `aria-hidden="false"` (sidebar always visible). But wait — on desktop, the sidebar should always be visible (no toggle). The `data-initial-open="false"` (default) means on desktop, the sidebar starts **closed** (aria-hidden=true). That's wrong — on desktop, the sidebar should be open.

**Actually, re-examine Basecoat sidebar behavior:**
- `data-initial-open`: initial state on desktop (≥breakpoint). Default `"false"` → sidebar starts closed on desktop. **This is wrong for the dashboard** — the sidebar should be open on desktop.
- `data-initial-mobile-open`: initial state on mobile (<breakpoint). Default `"false"` → sidebar starts closed on mobile. **This is correct** — on mobile, sidebar should be closed (drawer hidden) and opened via hamburger.
- `data-keep-mobile-sidebar-open`: if true, clicking a nav link on mobile doesn't auto-close the sidebar. Default not set → sidebar auto-closes on link click (correct behavior).

**For the dashboard:**
- On desktop: sidebar should be **open** (always visible). Need `data-initial-open="true"`.
- On mobile: sidebar should be **closed** (drawer). Need `data-initial-mobile-open="false"` (default).

**Fix:**

```js
<aside class="sidebar border-0 bg-background p-2" data-side="left" data-breakpoint="768" data-initial-open="true" data-initial-mobile-open="false">
```

**Remove `aria-hidden`** — let Basecoat set it via JS.

**Why `data-initial-open="true"` matters:** Without it, Basecoat sets the sidebar to closed on desktop (aria-hidden=true). The user would see no sidebar on desktop until they click the hamburger. **This is a critical bug** if the current code doesn't set it.

**Wait — let me check the current code again.** The current `aside.sidebar` has `aria-hidden="false"` hardcoded. Basecoat's init reads `data-initial-open` (default `"false"` → `t=false`), and on desktop (`window.innerWidth >= 768`), sets `o = t = false`. Then `r()` sets `aria-hidden="true"`. **So Basecoat would set aria-hidden="true" on desktop, overriding the HTML's `aria-hidden="false"`.** The sidebar would be hidden on desktop!

**But the user sees the sidebar on desktop in the live site.** How? Either:
1. The Basecoat JS isn't initializing the sidebar (because the selector `.sidebar` might not match due to the `aside` element, or because `data-sidebar-initialized` is already set).
2. The sidebar is showing because of the hardcoded `aria-hidden="false"` in HTML, and Basecoat's JS isn't overriding it (maybe because the init check `e.dataset.sidebarInitialized && "function"==typeof e.toggle` returns early).
3. The dashboard's custom `onClick` handler provides its own toggle behavior that doesn't use Basecoat's sidebar methods.

**Let me check what actually happens.** The Basecoat JS init for sidebar:
```js
e = e => {
  if(e.dataset.sidebarInitialized && "function"==typeof e.toggle) return; // skip if already initialized
  // ... init ...
  e.dataset.sidebarInitialized = "true";
}
```

The dashboard's `onClick` calls `root.querySelector(".sidebar").toggle?.()`. If `toggle` is undefined (because Basecoat hasn't initialized yet), the `?.()` does nothing. Then when Basecoat initializes, it sets `e.toggle`, but the sidebar is already in the HTML state (aria-hidden=false).

**Actually, the order of events:**
1. HTML renders with `aria-hidden="false"`.
2. Basecoat JS loads and initializes sidebar: reads `data-initial-open="false"` (default), on desktop sets `o=false`, calls `r()` which sets `aria-hidden="true"`.
3. **Now the sidebar is hidden on desktop!**

But the user reports the sidebar IS visible on desktop. So either:
- Basecoat JS is not initializing the sidebar (maybe the selector doesn't match, or init is skipped).
- Or the dashboard's `onClick` + custom styling keeps it visible despite Basecoat's aria-hidden.

**This needs browser verification.** The audit cannot determine this from code alone — the Basecoat JS might or might not be initializing the sidebar correctly.

**Recommendation:** Add `data-initial-open="true"` to ensure the sidebar is open on desktop. This is the safest fix — even if Basecoat's default `"false"` is wrong for the dashboard, we override it explicitly.

**Browser verification needed:**
1. Load a dashboard page at 1440px viewport — verify sidebar is visible (aria-hidden should be false).
2. Load a dashboard page at 320px viewport — verify sidebar is hidden (drawer closed), hamburger shows, clicking hamburger opens drawer.
3. Click a sidebar nav link on mobile — verify drawer closes.
4. Click the hamburger on mobile — verify drawer toggles open/close.
5. Inspect `aria-hidden` on the `aside.sidebar` element in each state.

---

## 4. Increase pagination button target size (P2)

**File:** `js/components/data-table.js`

**Current state:** Pagination buttons use `btn size-6 min-w-6 p-0` — rendering at approximately 24×24px (at the WCAG 2.5.8 threshold).

**Fix:** Increase to give a safety margin:

```js
// Option A: larger size class
class="btn size-7 min-w-7 p-0"

// Option B: add padding to increase clickable area
class="btn size-6 min-w-6 p-1"

// Option C: both
class="btn size-7 min-w-7 p-1"
```

**Recommended:** Option A (`size-7 min-w-7 p-0`) — gives ~28×28px target (size-7 is typically 28px in Basecoat), providing a comfortable margin above 24×24px.

**Also check:** The pagination footer in `data-table.js` — verify it includes Prev/Next buttons and page number buttons. The fix should apply to all of them.

**Verification:**
- In browser, inspect a pagination button — verify the clickable area (including padding) is ≥24×24px.
- Use browser devtools to measure the button's rendered size.

---

## 5. Verify/adjust icon-sm button sizes (P2)

**Files:** Multiple — search for `data-size="icon-sm"`.

**Current state:** Icon-sm buttons (e.g., order-form step +/-, remove item) may render at exactly 24×24px or smaller.

**Fix:** If browser verification shows icon-sm buttons at <24×24px, increase to `data-size="icon"` (typically 32×32) or add padding:

```js
// Current:
data-size="icon-sm"

// If too small:
data-size="icon"  // ~32×32

// Or keep icon-sm but add padding:
data-size="icon-sm" class="p-1"
```

**Verification:**
- Find all `data-size="icon-sm"` buttons in the codebase.
- In browser, inspect each — verify the clickable area is ≥24×24px.
- If any are below 24×24px, increase as above.

---

## 6. Add intermediate gap values + reduce auth page gaps on mobile (P3)

**File:** `css/theme.css` (add gap scale extensions)

**Current state:** Gap scale jumps from `gap-6` (24px) to `gap-14` (56px). No `gap-8` (32px), `gap-10` (40px), or `gap-12` (48px) available.

**Fix:** Add intermediate gap values to the project's CSS (Tailwind-style utilities):

```css
/* Intermediate gap values for finer spacing control */
.gap-7  { gap: calc(var(--spacing) * 3.5); }   /* ~28px */
.gap-8  { gap: calc(var(--spacing) * 4); }     /* ~32px */
.gap-9  { gap: calc(var(--spacing) * 4.5); }   /* ~36px */
.gap-10 { gap: calc(var(--spacing) * 5); }     /* ~40px */
.gap-11 { gap: calc(var(--spacing) * 5.5); }   /* ~44px */
.gap-12 { gap: calc(var(--spacing) * 6); }     /* ~48px */
.gap-13 { gap: calc(var(--spacing) * 6.5); }   /* ~52px */

/* Similarly for mt, mb, ml, mr, mx, my, pt, pb, pl, pr, px, py */
.mt-7  { margin-top: calc(var(--spacing) * 3.5); }
.mt-8  { margin-top: calc(var(--spacing) * 4); }
/* ... etc for other margins */
```

**Note:** Check if the project already uses Tailwind's gap utilities natively (via CDN or JIT). If Tailwind is configured with a custom spacing scale, these might already exist. Check `tailwind.config.js` or the CDN configuration.

**Auth page mobile gap reduction:**

**File:** `js/pages/auth/login.js` (and `forgot-password.js`, `reset-password.js` if applicable)

**Current state:** Auth pages use `gap-14` (56px) between hero and form, and `mt-14` (56px) on the SIGN IN button.

**Fix:** Reduce gaps on mobile, keep larger gaps on desktop:

```js
// Login page — change:
<div class="flex flex-col items-center justify-center gap-14 p-4 sm:p-6 lg:p-8">

// To:
<div class="flex flex-col items-center justify-center gap-8 sm:gap-14 p-4 sm:p-6 lg:p-8">

// And the SIGN IN button mt:
<button type="submit" class="mt-14 w-full sm:w-auto">

// To:
<button type="submit" class="mt-6 sm:mt-14 w-full sm:w-auto">
```

**Rationale:** On a 320px viewport, 56px gaps create long vertical scroll with lots of whitespace. 32px (`gap-8`) or 40px (`gap-10`) gaps are more appropriate for mobile while still providing visual separation.

**Similarly for forgot-password and reset-password pages** — apply the same pattern.

---

## 7. Remove hardcoded `aria-hidden="false"` from `aside.sidebar` (P3)

**File:** `js/layouts/dashboard-layout.js`

**Current state:** `<aside class="sidebar" ... aria-hidden="false">` — hardcoded in HTML. Basecoat's JS overrides this on init, but the hardcoded value is misleading for progressive enhancement and screen readers that read the initial HTML before JS runs.

**Fix:** Remove the hardcoded `aria-hidden`:

```js
// Before:
<aside class="sidebar border-0 bg-background p-2" data-side="left" aria-hidden="false">

// After:
<aside class="sidebar border-0 bg-background p-2" data-side="left" data-breakpoint="768" data-initial-open="true" data-initial-mobile-open="false">
```

Basecoat will set `aria-hidden` appropriately based on viewport and initial state.

---

## Implementation order

| Step | Task | File(s) | Est. effort |
|------|------|---------|-------------|
| 1 | Add `:focus-visible` ring | `css/theme.css` | 5 min |
| 2 | Add `scroll-padding-top` + `scroll-margin-top` | `css/theme.css` | 2 min |
| 3 | Add `data-breakpoint`, `data-initial-open`, `data-initial-mobile-open` to sidebar; remove `aria-hidden` | `js/layouts/dashboard-layout.js` | 3 min |
| 4 | Increase pagination button size | `js/components/data-table.js` | 2 min |
| 5 | Verify icon-sm buttons in browser; adjust if needed | Multiple files | 10 min (browser) + 5 min (code if needed) |
| 6 | Add intermediate gap values to CSS | `css/theme.css` | 5 min |
| 7 | Reduce auth page gaps on mobile | `js/pages/auth/login.js`, `forgot-password.js`, `reset-password.js` | 5 min |
| 8 | **Browser verification** — tab through dashboard, check focus ring, check pagination size, check mobile sidebar, check focus obscuration | Browser | 20 min |

---

## Browser verification checklist (before deploying)

1. **Focus ring:** Tab through every page (login, forgot-password, dashboard) — verify a visible ring appears on every focusable element.
2. **Pagination target size:** Open a page with a data-table (e.g., orders list, products list) — inspect pagination buttons — verify clickable area ≥24×24px.
3. **Mobile sidebar:** Resize browser to 320px — verify sidebar is hidden (drawer), hamburger is visible, clicking hamburger opens drawer, clicking nav link closes drawer.
4. **Focus obscuration:** On a dashboard page, tab to the first focusable element in main — verify it's visible below the sticky header.
5. **Scroll-margin-top:** Click a sidebar link — verify the target content is visible below the header.
6. **Text spacing:** In browser devtools, apply `*{ letter-spacing: 0.12em; word-spacing: 0.16em; line-height: 1.5; }` — verify:
   - Steps row scrolls horizontally and content is accessible.
   - Table content remains readable (text may wrap, but not clipped).
   - Auth page inputs don't overflow.
7. **Auth page mobile:** Resize to 320px — verify the login form is fully visible, not cut off, and the SIGN IN button is touchable.
8. **Focus ring without Basecoat:** Temporarily disable Basecoat CDN (comment out `<script>` in `index.html`) — verify focus ring still shows on all elements.

---

## Non-WCAG improvements (optional, good UX)

These are not WCAG issues but improve the user experience:

1. **Reduce the `gap-14` on auth pages** — even without mobile-specific reduction, the current 56px gap is generous. Consider `gap-10` as a default.
2. **Add `gap-8` (32px) and `gap-10` (40px)** to the project's spacing scale for more granular control.
3. **Consider reducing the login input height** from 79px to 64px or 56px — 79px is very tall for desktop. The float label area (43px top padding) is generous. A 64px input with 32px top padding would still be touch-friendly (64px >> 24px) and less visually heavy on desktop.
4. **Add a `gap-2` (8px) between the email and password fields** on the login form — currently `gap-6` (24px) is a bit large for two adjacent fields in a form. `gap-4` (16px) or `gap-3` (12px) would be tighter and more appropriate for grouped form fields.

---

## Related audits

- **Color contrast audit:** `AUDIT_REPORT.md` (2 P0, 6 P1, 6 P2, 3 P3 contrast findings)
- **Layout/spacing audit:** This document's companion `ui-ux-wcag-aa-layout-spacing-audit.md`
- **Combined fix approach:** When fixing contrast issues (e.g., green primary on white), ensure the new color also works for focus rings (if using primary as focus ring color).

---

## Notes for implementation

- All CSS changes go in `css/theme.css` (or the project's main stylesheet). Verify the correct file is the one loaded in `index.html`.
- JS changes to `js/layouts/dashboard-layout.js` affect the sidebar element's attributes. Test that Basecoat's sidebar init still works after the attribute changes.
- The `data-initial-open="true"` attribute is critical — without it, Basecoat may hide the sidebar on desktop (using default `"false"`).
- The pagination button size change in `js/components/data-table.js` affects all data-tables in the app. Verify no pagination button becomes too large on mobile.
- Auth page gap changes affect the visual layout. Test at both 320px and 1440px to ensure the form still looks balanced.
