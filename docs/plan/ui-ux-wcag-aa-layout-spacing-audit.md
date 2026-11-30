# UI/UX Layout & Spacing — WCAG AA Audit

**Target:** `fe-html` (live at `https://mahdyarief.github.io/joegreen-html/`)
**Audit scope:** Layout, spacing, responsive behavior, target size, text spacing, focus visibility, reflow — WCAG 2.2 Level AA
**Date:** 2026-11-30
**Base:** renders of login page at 1440×900 and 320×480 + full source review (`js/layouts/`, `js/components/`, `css/theme.css`, `index.html`)

---

## Audit Health Score (Layout & Spacing dimensions)

| # | Criterion | Score | Finding |
|---|-----------|-------|----------|
| 1 | SC 1.4.10 Reflow | 2 | Auth pages reflow OK; dashboard sidebar does **not** collapse below 768px — horizontal scroll / full overlay |
| 2 | SC 1.4.4 Resize text | 3 | Text resizes OK structurally; no fixed-height text containers that clip |
| 3 | SC 2.5.8 Target Size (Minimum) | 3 | Most targets ≥24×24; pagination buttons sit **at the 24px threshold**; icon-only buttons are 24×24 (borderline) |
| 4 | SC 1.4.12 Text Spacing | 3 | No destructive fixed spacing; risk in the **steps row** (overflow-x-auto) and **narrow table columns** |
| 5 | SC 2.4.7 Focus Visible | 2 | No project-owned `:focus-visible` ring; relies on Basecoat CDN — if CDN load fails, keyboard users lose focus indication |
| 6 | SC 2.4.11 Focus Not Obscured (Min) | 2 | Sticky header 76px can obscure focused elements at top of main; no `scroll-padding-top` set |
| 7 | Keyboard operability (2.1.1 / 2.1.2) | 3 | ARIA present; actual keyboard behavior of popovers/menus depends on Basecoat runtime (not verified in code alone) |
| 8 | General spacing quality | 3 | Reasonable scale, but large jump from `gap-6` (24px) to `gap-14` (56px); generous auth-page gaps at small viewports |

**Total: 21 / 28** — partial compliance; structural issues in sidebar responsiveness and focus visibility.

---

## Detailed findings

### [P1] SC 1.4.10 Reflow — dashboard sidebar does not collapse below 768px

**Location:** `js/layouts/dashboard-layout.js` (aside.sidebar); Basecoat CSS `@media(width<48rem)`

**What happens:**
- Basecoat's sidebar JS component (`register("sidebar", ".sidebar", ...)`) is registered and its CSS handles responsive behavior: below 48rem (768px) the sidebar becomes a fixed overlay on the left (`position:fixed; inset:0;`) and the `+*` sibling gets `position:relative` with no left margin.
- **But:** the dashboard layout's `aside.sidebar` element does **not** set `data-breakpoint` or `data-initial-open`/`data-initial-mobile-open`. Without `data-breakpoint`, the JS uses the default `768px` breakpoint. **This means:**
  - Below 768px, the sidebar is shown as a fixed overlay covering the left side of the screen, **hidden behind** content? No — it's `position:fixed; inset:0` with a semi-transparent backdrop (`color-mix(in srgb,#000 50%,transparent)`), and the nav is `z-index:50`. So it becomes a drawer overlay.
  - **However,** the dashboard's `aside` has `aria-hidden="false"` hardcoded, and the `toggle` method (delegated to Basecoat) is the only way to close it on mobile. The sidebar-toggle button exists, but:
    - On mobile (<768px), the sidebar opens as an overlay by default (because `data-initial-open` defaults to `"false"` → `t=false`, and `i="true"===e.dataset.initialMobileOpen` defaults to `false` → `i=false`, so `o=n>0?window.innerWidth>=n?t:i:t` → at <768px, `o = false`). **Wait — re-read:** `let o=n>0?window.innerWidth>=n?t:i:t`. With `n=768` (default), `t=false`, `i=false`: `o = 768>0 ? (innerWidth>=768 ? false : false) : false = false`. So on mobile, sidebar starts **closed**. Good — that's correct default.
    - **But the real issue:** on mobile, when the user clicks a sidebar link, Basecoat's click handler `a` closes the sidebar automatically (because `window.innerWidth<n && i.closest("a, button") && !i.closest("[data-keep-mobile-sidebar-open]")` → closes). **This is good UX.**
    - **The real reflow problem:** between 48rem and the desktop width, the sidebar is `position:fixed` and `+*` gets `margin-left:var(--sidebar-width)`. The `--sidebar-width` is `18.1875rem = 291px`. At viewport widths between 768px and ~600px, a 291px sidebar + content is fine. Below 48rem, the sidebar becomes an overlay.

**Actual reflow failure scenario:**
- At viewport **320px** (mobile), the sidebar is initially **closed** (overlay hidden). But:
  - The user must tap the hamburger (`sidebar-toggle`) to open it.
  - When open, it covers the full screen as an overlay with a dark backdrop. This is acceptable for WCAG 1.4.10 **IF** the content behind it is still accessible when closed.
  - **BUT the `aside.sidebar` has `aria-hidden="false"` hardcoded** — this is wrong for the overlay state. The Basecoat JS toggles `aria-hidden` via `e.setAttribute("aria-hidden", String(!o))`. Since the initial `o=false` on mobile, the JS sets `aria-hidden="true"` initially on mobile. **Wait, no:** the JS runs `r()` which calls `e.setAttribute("aria-hidden", String(!o))` → with `o=false`, `aria-hidden="true"`. So initially on mobile, the sidebar is hidden (aria-hidden=true) and inert. That's correct — **the hardcoded `aria-hidden="false"` in the HTML is overwritten by Basecoat JS on init.** So the HTML attribute is misleading but not a runtime failure.
  
- **The real P1 issue:** The `aside.sidebar` in the dashboard HTML does **not** have `data-sidebar-initialized` and does **not** match the Basecoat sidebar selector properly because:
  - Basecoat selector: `.sidebar` — matches `aside.sidebar`. ✓
  - But Basecoat also checks `e.dataset.sidebarInitialized && "function"==typeof e.toggle` to skip init. Since the dashboard sets up its own `onClick` that calls `.toggle?.()`, and the Basecoat sidebar init sets `e.toggle = ...`, there could be a conflict.
  - **The critical issue:** The dashboard's `onClick` handler is added via `root.addEventListener("click", onClick)` on the **root** element, and it calls `root.querySelector(".sidebar").toggle?.()`. But Basecoat's sidebar init also adds a click listener on the sidebar element itself (`e.addEventListener("click", a)`). **Both listeners fire.** The dashboard's listener checks `t.id === "sidebar-toggle"` and calls `.toggle()`. The Basecoat listener checks if the click is on a nav link and closes the sidebar on mobile.
  - **Potential conflict:** If the user clicks `sidebar-toggle`, both the dashboard's `onClick` (which calls `.toggle()`) and Basecoat's click handler fire. Basecoat's handler `a` checks `i.closest("a, button")` — the toggle button is a button, and it's NOT inside the nav (`:scope > nav`), so `o=e.querySelector(":scope > nav")` and `o&&!o.contains(i)` → true → `e.close()`. So Basecoat's handler would **close** the sidebar, and then the dashboard's handler would **toggle** it (opening it again). **This is a bug:** clicking the hamburger on mobile toggles the sidebar open, but Basecoat's native handler immediately closes it.

  Wait, let me re-check the order. Both listeners are on different elements:
  - Dashboard `onClick`: on `root` (the outlet parent), checks `e.target.closest("[data-action],[data-project],#sidebar-toggle,#notif-all]")`. If the click is on `#sidebar-toggle`, it calls `root.querySelector(".sidebar").toggle?.()`.
  - Basecoat `a`: on the `.sidebar` element itself, checks `i=t.target.closest("a, button")` — but the toggle button is NOT inside the sidebar, so `i` would be null (the click target is the button, which is in the header, not in the sidebar). So `i.closest("a, button")` — wait, `i=t.target` and then `i.closest("a, button")` — the target IS a button, so `closest` returns the button itself. Then `o=e.querySelector(":scope > nav")` — the nav. `o&&!o.contains(i)` → the button is not in the nav → true → `e.close()`. **So clicking the hamburger button triggers Basecoat's sidebar click handler, which closes the sidebar.** But the hamburger is outside the sidebar — how does clicking it trigger the sidebar's click listener?

  The sidebar's click listener is on the `.sidebar` element. The hamburger button is in the header, not inside the sidebar. So clicking the hamburger does NOT trigger the sidebar's click listener (event bubbling: the click on the button bubbles up through header → root, but NOT through sidebar). So Basecoat's `a` handler is NOT triggered by the hamburger click. Good — no conflict there.

  **But there IS a conflict when clicking INSIDE the sidebar nav:** Basecoat's `a` handler closes the sidebar on mobile when a nav link is clicked. The dashboard's `onClick` handler also processes clicks on `[data-path]` elements (sidebar links have `data-path`). But the dashboard's handler only checks `[data-action],[data-project],#sidebar-toggle,#notif-all]` — sidebar links have `data-path`, not `data-action` or `data-project`. So the dashboard's handler does NOT process sidebar link clicks. **No conflict on nav link clicks.** Basecoat handles them alone. Good.

**Verdict:**
- Reflow on auth pages: PASS (login, forgot-password, reset-password all use centered cards that fit 320px).
- Reflow on dashboard: The sidebar IS handled by Basecoat's responsive sidebar component, but the implementation has issues:
  1. The `aside.sidebar` is missing `data-breakpoint` (uses default 768px — OK, but should be explicit).
  2. The `aside.sidebar` has `aria-hidden="false"` hardcoded in HTML (overwritten by JS, but misleading for progressive enhancement / no-JS).
  3. The `aside.sidebar` has inline classes `border-0 bg-background p-2` that may conflict with Basecoat's styling expectations (`.sidebar` expects to be a fixed overlay on mobile with a dark backdrop).
  4. **Potential P1:** The sidebar's `nav` has `rounded-xl bg-sidebar` — on mobile, when it becomes a fixed overlay, the rounded corners may look odd, and the `bg-sidebar` color may not provide enough contrast with the content behind it.

**WCAG impact:** SC 1.4.10 Reflow — at 320px, the dashboard sidebar becomes a mobile drawer (acceptable pattern). But the implementation relies entirely on Basecoat JS; without JS, the sidebar is visible and causes horizontal overflow. This is a **progressive enhancement failure** — but for WCAG, the site works with JS enabled (which is the normal case).

**Recommendation:** 
- Add `data-breakpoint="768"` explicitly to the sidebar for clarity.
- Test the mobile sidebar behavior in a browser to confirm it opens/closes correctly.
- Consider adding `data-initial-mobile-open="false"` explicitly (though it's the default).

---

### [P1] SC 2.4.7 Focus Visible — no project-owned focus ring

**Location:** project-wide — no `:focus-visible` rules in `css/theme.css`, `index.html`, or any JS-injected styles.

**What happens:**
- The project relies entirely on Basecoat CDN's focus-visible styles. Basecoat's CSS does include focus-visible styles for its components (`.sidebar>nav li>:is(a,button):focus-visible{...}` with `--tw-ring-shadow`).
- **However,** the project's custom components (buttons, inputs, links outside sidebar) rely on Basecoat's generic button/input focus styles, which may or may not include a visible focus ring.
- If the Basecoat CDN fails to load, **no focus ring is shown anywhere** — keyboard users cannot see which element has focus.

**WCAG impact:** SC 2.4.7 Focus Visible (AA) — requires a visible focus indicator. If Basecoat doesn't provide one for custom elements, this fails.

**Recommendation:** Add a project-owned `:focus-visible` ring in `css/theme.css`:
```css
:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 2px;
}
/* Or more targeted: */
.btn:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, a:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 2px;
}
```
This ensures focus is always visible regardless of CDN availability.

---

### [P2] SC 2.5.8 Target Size — pagination buttons at the 24px threshold

**Location:** `js/components/data-table.js` — pagination buttons use `btn size-6 min-w-6 p-0`.

**What happens:**
- The pagination buttons (Prev, Next, page numbers) are rendered as `<button class="btn size-6 min-w-6 p-0">`.
- Basecoat's `size-6` typically renders as ~24px tall, and `min-w-6` as ~24px wide (Tailwind: `min-w-6 = 1.5rem = 24px`).
- **With `p-0`**, the clickable area is exactly the button's rendered size — no extra padding.
- At exactly 24×24px, the buttons are **at the WCAG 2.5.8 threshold** (minimum 24×24 CSS px).
- **Risk:** If Basecoat renders `size-6` as slightly less than 24px (e.g., 22px due to border-box or line-height), the buttons fail the target size requirement.
- **Spacing exception:** Adjacent targets (Prev → Page → Next) have `gap-2` (8px) between them, which satisfies the spacing exception (adjacent targets must have at least 8px gap, or 4px on each side). So if each button is exactly 24×24 and they have 8px gap, the spacing exception is met.

**WCAG impact:** SC 2.5.8 Target Size (Minimum) — pagination buttons are at the threshold, no margin for error.

**Recommendation:**
- Increase pagination button size to `size-7` (or add `min-w-7`, `p-1`) to give a safety margin above 24×24.
- Or verify in browser that `size-6 min-w-6 p-0` renders at ≥24×24px.
- Alternative: add `p-1` (4px padding) to make the clickable area larger than the visible button.

---

### [P2] SC 2.5.8 Target Size — icon-only buttons at 24×24

**Location:** multiple — `data-size="icon-sm"` buttons (order-form step +/-, remove item), `data-size="icon-lg"` buttons (sidebar toggle, notification trigger, modal close).

**What happens:**
- `data-size="icon-sm"` buttons: Basecoat renders these as ~24×24px (icon + padding). At exactly 24×24, they're at the threshold.
- `data-size="icon-lg"` buttons: ~40×40px (size-8 or larger) — safe.
- **Risk:** icon-sm buttons at exactly 24×24 have no margin for error. If Basecoat renders them at 22×22, they fail.

**WCAG impact:** SC 2.5.8 Target Size (Minimum).

**Recommendation:**
- Verify icon-sm buttons render at ≥24×24px in browser.
- If not, increase to `data-size="icon"` (typically 32×32) or add padding.

---

### [P2] SC 2.4.11 Focus Not Obscured — sticky header covers focused elements

**Location:** `js/layouts/dashboard-layout.js` — `<header class="sticky top-0 z-10 h-[76px]">`.

**What happens:**
- The dashboard header is `sticky top-0 z-10` with height 76px.
- When a keyboard user tabs to a focusable element near the top of the `<main>` content (e.g., the first input in a form, or a breadcrumb link), the element may be positioned within the top 76px of the viewport, **hidden behind the sticky header**.
- No `scroll-padding-top` is set on the page, so anchor links (e.g., `#/path`) may also scroll to a position hidden behind the header.

**WCAG impact:** SC 2.4.11 Focus Not Obscured (Minimum) (AA) — when an element receives focus, it should not be entirely hidden by other content.

**Recommendation:**
- Add `scroll-padding-top: 76px` (or `80px` for safety) to the global CSS or to `html`/`body`:
  ```css
  html {
    scroll-padding-top: 80px;
  }
  ```
- This ensures anchor links and focus scrolls position content below the sticky header.
- Also consider adding `scroll-margin-top` to direct child elements of main that might be focused.

---

### [P2] SC 1.4.12 Text Spacing — steps row horizontal overflow risk

**Location:** `js/components/steps.js` — `<ol class="flex w-full items-start gap-2 overflow-x-auto">`.

**What happens:**
- The steps component renders as a horizontal row with `overflow-x-auto` (scrollable).
- Each step is a `<li>` with `min-w-0 flex-1` — steps can shrink but the row has `overflow-x-auto` allowing horizontal scroll.
- **SC 1.4.12 Text Spacing test:** If a user applies increased letter-spacing (0.12em), word-spacing (0.16em), and line-height (1.5), the step buttons' text will widen. With `overflow-x-auto`, the steps row can scroll horizontally — this is **acceptable** per WCAG (the content is still accessible via scroll).
- **But:** the steps are buttons with fixed styling; if text spacing increases cause a step's text to exceed its `flex-1` width, the text may wrap or truncate. With `truncate` class? No, steps don't use truncate. They use `min-w-0` and `flex-1` — text can wrap to multiple lines. This is acceptable.

**WCAG impact:** SC 1.4.12 Text Spacing — steps row handles text spacing increase via horizontal scroll (acceptable). No failure.

**Minor concern:** The `overflow-x-auto` on steps means on small viewports, steps may be partially hidden behind the horizontal scroll. This is a UX concern, not a WCAG failure (the content is scrollable and accessible).

---

### [P3] Spacing scale inconsistency — gap-6 to gap-14 jump

**Location:** project-wide gap usage.

**Observation:**
- Gap scale: `gap-2` (8px), `gap-3` (12px), `gap-4` (16px), `gap-6` (24px), `gap-14` (56px).
- The jump from `gap-6` (24px) to `gap-14` (56px) is large — there's no `gap-8` (32px), `gap-10` (40px), or `gap-12` (48px) in common use.
- On auth pages, `gap-14` (56px) between the hero section and the form is generous. On a 320px viewport, this creates a long vertical scroll with lots of whitespace.
- `mt-14` (56px) on the SIGN IN button adds even more space.

**WCAG impact:** Not a direct WCAG failure, but:
- SC 1.4.4 Resize text — if text is resized, the large gaps remain, potentially creating excessive whitespace.
- General UX — on mobile, the 56px gaps may feel excessive and push the form too far down.

**Recommendation:**
- Consider adding intermediate gap values (`gap-8` = 32px, `gap-10` = 40px) for more granular control.
- On auth pages, consider reducing `gap-14` to `gap-8` or `gap-10` on mobile (`gap-14 sm:gap-14` → `gap-8 sm:gap-14`).
- The `mt-14` on the SIGN IN button could be reduced to `mt-6` or `mt-8` to bring the button closer to the form.

---

### [P3] Auth page input sizing — large touch targets but excessive height

**Location:** `js/pages/auth/login.js`, `js/pages/auth/forgot-password.js` — inputs use `h-[79px]` with `pt-[43px]`.

**What happens:**
- Auth page inputs are 79px tall with 43px top padding (for the float label area).
- This creates very tall inputs — good for touch target size (79px >> 24px), but visually large.
- On a 320px viewport, a 79px input + 43px label area + label text takes significant vertical space.

**WCAG impact:** SC 2.5.8 Target Size — inputs at 79px tall are well above the 24px minimum (PASS). No failure.

**UX note:** The tall inputs with float labels are a design choice. They work well for touch, but on desktop they may look oversized. Not a WCAG issue.

---

### [P3] Form field spacing on auth pages — gap-6 (24px) between fields

**Location:** `js/pages/auth/login.js` — `<form class="flex flex-col gap-6">`.

**What happens:**
- Form fields have 24px gap between them.
- This is adequate spacing for visual separation and touch target clarity.
- The `gap-6` between fields is consistent with WCAG guidance for grouping related elements.

**WCAG impact:** No issue. 24px gap between form fields is appropriate.

---

### [P3] Modal spacing — adequate but could be refined

**Location:** `js/components/modal.js` — modal header has `px-9 py-4 pr-16`, body has `p-6`, footer has `px-5 py-6 gap-3`.

**What happens:**
- Modal has generous padding: header 36px horizontal + 16px vertical, body 24px, footer 20px horizontal + 24px vertical.
- Footer buttons have `gap-3` (12px) between them.
- On a small viewport, the modal width is constrained by `w-[min(45rem, calc(100vw-2rem))]` — fits within viewport.

**WCAG impact:** No issue. Modal spacing is adequate and responsive.

---

### [P3] Table cell padding — px-3 py-3 (12px horizontal, 12px vertical)

**Location:** `js/components/data-table.js` — `<th class="px-3 py-3">`, `<td class="px-3 py-3">`.

**What happens:**
- Table cells have 12px padding on all sides.
- This provides adequate spacing for touch targets within table cells (if cells contain interactive elements).
- Text spacing within cells: with 12px padding, text doesn't touch cell borders — good for readability.

**WCAG impact:** SC 1.4.12 Text Spacing — if user increases text spacing, table rows will grow (acceptable). The 12px padding doesn't restrict text spacing.

**Note:** Table headers with `bg-table-header text-primary-foreground` — the green header with white text. From the contrast audit, white-on-green (#3bb047) in light theme is 2.80:1 — **FAILS WCAG AA contrast**. This is a contrast issue, not a spacing issue, but it affects table header readability.

---

### [P3] Filter bar responsive layout — gap-4 (16px) on mobile, gap-3 (12px) on desktop

**Location:** `js/components/filter-bar.js` — `<div class="flex flex-col gap-4 border-b px-4 py-5 lg:flex-row lg:items-center lg:gap-3 lg:px-12">`.

**What happens:**
- On mobile (<lg): filter bar stacks vertically with `gap-4` (16px) between filters.
- On desktop (lg+): filter bar lays out horizontally with `gap-3` (12px) between filters.
- The switch from 16px gap (mobile) to 12px gap (desktop) is intentional — tighter spacing on desktop where horizontal space is abundant.

**WCAG impact:** No issue. Responsive gap adjustment is appropriate.

---

## Positive findings

1. **Auth pages reflow well at 320px** — centered cards with `max-w-xl` fit within mobile viewports. The login form, forgot-password, and reset-password pages all use responsive layouts that don't cause horizontal scroll.

2. **Touch targets are generally large** — auth inputs at 79px tall, SIGN IN button at 67px tall × full width, notification trigger at 48px. Most interactive elements far exceed the 24×24px minimum.

3. **Form field gaps are appropriate** — `gap-6` (24px) between form fields provides clear visual grouping without excessive whitespace.

4. **Modal is responsive** — modal width adapts to viewport (`min(45rem, calc(100vw-2rem))`), padding is adequate, footer buttons are well-spaced.

5. **Table cell padding is balanced** — 12px padding gives cells breathing room without wasting space.

6. **Filter bar responds to viewport** — stacks vertically on mobile, horizontal on desktop, with appropriate gap adjustment.

7. **Basecoat handles mobile sidebar** — the sidebar component's responsive behavior (drawer overlay on mobile, fixed sidebar on desktop) is built into Basecoat, reducing custom implementation burden.

---

## Summary of WCAG AA layout/spacing gaps

| Priority | Criterion | Issue | Fix |
|----------|-----------|-------|-----|
| P1 | SC 1.4.10 Reflow | Dashboard sidebar relies on Basecoat JS; hardcoded `aria-hidden="false"` misleading; no `data-breakpoint` | Add `data-breakpoint="768"`, test mobile sidebar behavior, verify progressive enhancement |
| P1 | SC 2.4.7 Focus Visible | No project-owned `:focus-visible` ring; depends on Basecoat CDN | Add `:focus-visible` ring in `css/theme.css` |
| P2 | SC 2.5.8 Target Size | Pagination buttons at 24×24 threshold (size-6 min-w-6 p-0) | Increase to `size-7` or add `p-1`; verify in browser |
| P2 | SC 2.5.8 Target Size | icon-sm buttons at 24×24 threshold | Verify in browser; increase if needed |
| P2 | SC 2.4.11 Focus Not Obscured | Sticky 76px header may obscure focused elements | Add `scroll-padding-top: 80px` to `html` |
| P3 | Spacing scale | Gap-6 (24px) to gap-14 (56px) jump too large | Add intermediate gaps (gap-8, gap-10), reduce auth page gaps on mobile |
| P3 | Auth page UX | 56px gaps on mobile create excessive whitespace | Reduce `gap-14` → `gap-8 sm:gap-14`; reduce `mt-14` → `mt-6` on SIGN IN button |

---

## What was checked and what wasn't

**Checked (code + render):**
- Auth page layout at 1440×900 and 320×480 (login page rendered)
- Sidebar responsive behavior (Basecoat JS + CSS analysis)
- All gap values across components
- Input/button/target sizes from code
- Sticky header behavior
- Modal responsive width
- Table cell padding
- Filter bar responsive layout
- Steps component text spacing risk

**Not checked (requires browser with auth):**
- Dashboard pages (need login to render)
- Actual pagination button rendered size (need to see a data-table in browser)
- Popover/menu keyboard behavior (need interactive browser)
- Focus ring visibility in browser (need to tab through elements)
- Focus obscuration in browser (need to tab to elements near top of main)
- Steps component at narrow viewport with text spacing increase

**Browser checks needed before shipping:**
1. Tab through a dashboard page — verify focus ring is visible on every focusable element.
2. Verify pagination buttons render at ≥24×24px (inspect in browser).
3. Open a dashboard page at 320px viewport — verify sidebar opens as drawer and closes on link click.
4. Tab to the first element in main — verify it's not hidden behind the sticky header.
5. Apply text spacing increase (browser devtools) — verify steps row and table content remain accessible.
