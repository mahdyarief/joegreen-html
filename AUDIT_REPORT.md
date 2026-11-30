# Impeccable Audit Report — JOE Green (fe-html)

**Target:** fe-html (live HTML/JS demo at `index.html`)
**Date:** 2026-11-30
**Audit type:** Technical quality + WCAG AA accessibility evaluation

---

## Audit Health Score

| # | Dimension | Score | Key Finding |
|---|-----------|-------|-------------|
| 1 | Accessibility (A11y) | 2 | WCAG AA partially met; contrast failures on primary/badge colors, no visible focus ring, no reduced-motion support |
| 2 | Performance | 3 | Good — charts disable animations, no layout thrash detected in sampled components |
| 3 | Theming | 3 | Token system present and used; dark theme mostly passes; light theme has several failing pairs |
| 4 | Responsive Design | 3 | Responsive grid/layout present; touch target sizing and some hardcoded widths need review |
| 5 | Implementation Integrity | 3 | Coherent product-specific system; ARIA usage is strong in core components; focus management is the weak spot |
| **Total** | | **14/20** | **Good (14–17 band)** — address weak dimensions |

**Rating band:** Good (14–17). Address weak dimensions before shipping WCAG AA.

---

## Implementation Integrity Verdict

**Pass with caveats.** The implementation expresses a coherent, product-specific system built on Basecoat + Tailwind CSS v4 + a custom theme token layer. Core interactive components (modal, search-select, data-table pagination, filter-bar, status-badge, breadcrumb, sidebar, user/project menus) carry proper ARIA roles/labels/states. Forms use `aria-invalid`, `role="alert"`, and inline validation messaging. Content is product-accurate, not decorative filler.

**Weak spot:** focus management and visible focus indication are under-specified. Several popover/menu triggers lack robust keyboard handling at the source-file level (the visual rendering depends on Basecoat's built-in behaviors, which I cannot verify without a browser), and the project carries no custom `:focus-visible` ring.

---

## Executive Summary

- **Audit Health Score:** **14/20** (Good)
- **Total issues:** 17 findings (2 P0, 6 P1, 6 P2, 3 P3)
- **Top critical issues:**
  1. **P0 — No visible keyboard focus indicator in project CSS.** Relying on Basecoat CDN for `focus-visible` is risky; if the CDN reset suppresses it, keyboard users lose focus tracking across the entire app.
  2. **P0 — No `prefers-reduced-motion` support.** No `@media (prefers-reduced-motion)` block exists; Tailwind's `motion-reduce:` variant is unused. Users with vestibular disorders get no relief from any motion or transition.
  3. **P1 — Primary green (#3bb047) fails WCAG AA contrast on white in the light theme (2.80:1).** This is the brand's primary action color and is used on buttons, the "Forgot Password?" link, active step indicators, and "selected" badges. It fails for normal-size text and for large text it is borderline (below 3:1).
  4. **P1 — Badge outline variants fail contrast.** chart-2, chart-3, chart-4, chart-5, status-lime, and destructive badges sit on tinted backgrounds that drop contrast to 1.88–2.55:1. Text is only legible because the label itself is a separate token; the badge's own color semantics are not WCAG AA on the tinted fill.
  5. **P1 — Light-theme `muted-foreground` (#777682) is 4.47:1 on white — passes AA large text only, not normal text.** Used extensively for secondary descriptions, hints, and empty-state text at normal size.

- **Recommended next steps:**
  1. Add a visible, themed `:focus-visible` ring in the project's own CSS (or verify Basecoat CDN provides one and document it).
  2. Add `prefers-reduced-motion` handling and audit for motion that can be reduced.
  3. Fix light-theme primary contrast (darken green or adopt a token that passes) — this is the highest-impact single change.
  4. Fix badge outline contrast (bring tint opacity down or switch to solid/border-only semantics for small badges).
  5. Re-audit after fixes.

> You can ask me to run these one at a time, all at once, or in any order you prefer.
>
> Re-run `/impeccable audit` after fixes to see your score improve.

---

## Detailed Findings by Severity

### [P0] No visible keyboard focus indicator in project CSS
- **Location:** Project-wide — no `:focus-visible` rule in `css/theme.css`, `index.html`, or any JS-injected styles.
- **Category:** Accessibility — Keyboard navigation / Focus visibility (WCAG 2.4.7 Focus Visible, 2.4.11 Focus Not Obscured at AA; 2.4.13 at AAA).
- **Impact:** Keyboard users cannot reliably see which control has focus. If Basecoat's CDN reset neutralizes native browser focus outlines, the entire app becomes keyboard-unfriendly. Even if Basecoat supplies one, the project should not depend on a third-party CDN for an a11y-critical visual cue.
- **WCAG/Standard:** WCAG 2.2 SC 2.4.7 (AA), 2.4.11 (AA), 2.4.13 (AAA).
- **Recommendation:** Add a themed focus-visible ring in `css/theme.css` (or a small supplement) using `--ring`. Example shape: `:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }` plus button/input-specific refinements. Verify that Basecoat's reset does not already set `outline: none` without a replacement.
- **Suggested command:** `/impeccable polish` (then verify with a keyboard-navigation walk-through in browser).

### [P0] No `prefers-reduced-motion` support
- **Location:** Project-wide — no `@media (prefers-reduced-motion)` block; no `motion-reduce:` Tailwind variant usage detected in project files.
- **Category:** Accessibility — Motion sensitivity (WCAG 2.3.3 Animation from Interactions, AA; SC 2.3.1 at A for three-flash rule).
- **Impact:** Any CSS transitions/animations (sidebar, dialog open/close, hover transitions, scroll-behavior) run for users who have motion sensitivity turned on. No tailored alternative is provided.
- **WCAG/Standard:** WCAG 2.2 SC 2.3.3 (AA).
- **Recommendation:** Add a global `@media (prefers-reduced-motion: reduce)` block that neutralizes non-essential motion (transitions/animations to `none` or `0s`, `scroll-behavior: auto`) while preserving focus affordances and state-change feedback. Audit for motion that currently blocks reading or focus and remove or replace it. Keep state changes visible (e.g., a dialog opening still needs to read as "opened").
- **Suggested command:** `/impeccable adapt` (motion/reduced-motion) followed by `/impeccable polish`.

### [P1] Primary green (#3bb047) fails contrast on white in light theme
- **Location:** `css/theme.css` — `--primary: #3bb047`, `--primary-foreground: #ffffff` (light). Used via `text-primary`, `bg-primary`, `bg-sidebar` (primary), "Forgot Password?" link, active step indicator, selected badge, truck-capacity card selection ring.
- **Category:** Accessibility — Color contrast (WCAG 1.4.3 Contrast Minimum, AA).
- **Impact:** Normal-size text/labels in primary green on white fail at 2.80:1. This is the most visible brand color on the page and appears on actionable text and selected-state indicators users rely on.
- **WCAG/Standard:** WCAG 2.2 SC 1.4.3 (AA). 2.80:1 < 4.5:1 (normal text) and < 3.0:1 (large text).
- **Recommendation (pick one):**
  - Prefer: darken `--primary` in the light theme to a green that passes 4.5:1 on white (approx #2f8f3a or darker), and re-tokenize `--primary-foreground` accordingly; keep the brand feel but meet AA.
  - Alternative if brand green is fixed: use primary only on large text / icon contexts and use a darker shade for text, or pair primary text on a white background only where size ≥ large and accept the borderline.
  - Keep `--primary` on `bg-primary` surfaces (buttons/sidebar) where the foreground is `--primary-foreground`; those pairings must also pass (currently white-on-green is 2.80:1 in light — same fix needed on the button text).
- **Suggested command:** `/impeccable colorize` (re-tokenize primary for AA) / `/impeccable polish`.

### [P1] Light-theme primary-foreground (#fff) on primary green (#3bb047) fails contrast
- **Location:** `css/theme.css` — button fill `bg-primary` + `text-primary-foreground` (white) on `#3bb047`.
- **Category:** Accessibility — Color contrast (WCAG 1.4.3).
- **Impact:** Button labels ("SIGN IN", etc.) render white text on the brand green at 2.80:1 — fails AA. This is the primary call-to-action text in the light theme.
- **WCAG/Standard:** WCAG 2.2 SC 1.4.3 (AA).
- **Recommendation:** Same root cause as the primary-on-white failure. Darkening `--primary` to a shade that passes 4.5:1 for the foreground (white) on the green, or switching button foreground to a darker on-green token, resolves both the text-on-green and green-on-white problems together. Re-evaluate `--sidebar-primary` and `--sidebar-primary-foreground` in light theme too (white on `#27273e` passes at 14.52:1, so sidebar is fine; the green-on-white and white-on-green cases are the failures).
- **Suggested command:** `/impeccable colorize` / `/impeccable polish`.

### [P1] Badge outline variants fail contrast on tinted fills (light theme)
- **Location:** `js/components/status-badge.js` — outline badges use `bg-chart-N/10`, `bg-status-lime/10`, `bg-destructive/10`, `bg-chart-3/10`, etc., with text in the saturated hue.
- **Category:** Accessibility — Color contrast (WCAG 1.4.3); also a color-alone semantics risk (SC 1.4.1 Use of Color) though the component ships a text label, which mitigates it.
- **Impact:** The badge's text color on its own tinted background falls below AA: chart-2 2.55:1, chart-3 1.90:1, chart-4 2.34:1, status-lime 1.88:1, chart-5 3.69:1 (large only), destructive 4.14:1 (large only). Note: the label text inside the badge is what carries the meaning; the contrast between that label and the *tinted badge fill* is what fails.
- **WCAG/Standard:** WCAG 2.2 SC 1.4.3 (AA). SC 1.4.1 (A) Use of Color — already mitigated by always shipping a text label, but color contrast of the label against its immediate background still must pass.
- **Recommendation:**
  - Lowest-risk: raise the tint opacity (e.g. `/20` or `/25`) or drop the tint entirely for small badges and rely on the border + text color only — but verify the text-on-white inside the badge still passes (text color is saturated; on white most are borderline-to-failing too, so a tint that is too light hurts and a tint that is too dark may not help either).
  - Better: make the badge label text a high-contrast neutral or a darker shade of the hue, and keep the tint subtle — ensuring label vs immediate background ≥ 4.5:1.
  - If the badge sits on white card background and the tint is decorative, consider removing the tint and using a stronger border + the saturated text on white — but saturated green/blue/purple on white is itself borderline (green ~2.8, blue ~2.3, purple ~3.7 on white), so a darkened text color or a darker badge surface is the real fix.
  - Concretely for the chart-3/4/5 and status-lime cases (worst ratios): darken the text color used on those badges, or increase the tint so the background is dark enough to lift contrast, then re-measure.
- **Suggested command:** `/impeccable colorize` (badge palette) / `/impeccable polish`.

### [P1] Light-theme `muted-foreground` (#777682) fails AA for normal-size text
- **Location:** `css/theme.css` — `--muted-foreground: #777682` (light). Used extensively: hints, descriptions, empty-state text, secondary labels, timestamps, footer metadata — mostly at normal size.
- **Category:** Accessibility — Color contrast (WCAG 1.4.3).
- **Impact:** 4.47:1 on white — passes AA only for large text (≥18pt or ≥14pt bold); normal-size secondary text fails. Many uses in the project are normal-size (e.g. `text-xs`, `text-sm` hints and descriptions).
- **WCAG/Standard:** WCAG 2.2 SC 1.4.3 (AA).
- **Recommendation:** Darken `--muted-foreground` in the light theme to ≥4.5:1 on white (approx #5e5e6b or darker). Re-measure on `--muted` backgrounds too (currently 4.21:1 on `#f8f8f8` — also below AA for normal text). Keep the same hue family so the "muted" feel is preserved.
- **Suggested command:** `/impeccable colorize` (muted-foreground) / `/impeccable polish`.

### [P2] Dark-theme `sidebar-primary-foreground` (#0c0c26) on sidebar (#27273e) fails contrast
- **Location:** `css/theme.css` — `.dark` block: `--sidebar-primary-foreground: #0c0c26` on `--sidebar: #27273e`.
- **Category:** Accessibility — Color contrast (WCAG 1.4.3).
- **Impact:** 1.32:1 — fails badly. Any light-on-dark sidebar primary text in dark mode is illegible. This token is used for the active sidebar link highlight and sidebar primary elements in dark theme.
- **WCAG/Standard:** WCAG 2.2 SC 1.4.3 (AA).
- **Recommendation:** Swap `--sidebar-primary-foreground` in dark theme to a light color that passes on `#27273e` (e.g. `#e6e6ec` or the dark `--foreground`). The dark `--sidebar-primary: #4cc458` on `#27273e` passes at 6.46:1, so the issue is specifically the light foreground on the dark sidebar — fix the foreground token.
- **Suggested command:** `/impeccable colorize` (dark theme sidebar-primary-foreground) / `/impeccable polish`.

### [P2] Dark-theme destructive (#dc2626 est) on dark background fails AA for normal text
- **Location:** `css/theme.css` (inferred) — destructive text in dark theme; exact destructive token not defined in the file I read, but usage of `text-destructive` in dark pages implies a red on `#161622`.
- **Category:** Accessibility — Color contrast (WCAG 1.4.3).
- **Impact:** #dc2626 on `#161622` ≈ 3.71:1 — passes AA large text only, fails normal. Red error text at normal size in dark theme is borderline.
- **WCAG/Standard:** WCAG 2.2 SC 1.4.3 (AA).
- **Recommendation:** If a dark-theme destructive token exists, darken it or brighten the red to ≥4.5:1 on the dark background. Prefer a darker, more saturated red that lifts contrast while staying semantically "destructive."
- **Suggested command:** `/impeccable colorize` (dark destructive) / `/impeccable polish`.

### [P2] Light-theme chart-5 (#8c61ed) on white is large-text-only
- **Location:** `css/theme.css` — `--chart-5: #8c61ed` (light). Used for purple status badges/chart elements.
- **Category:** Accessibility — Color contrast (WCAG 1.4.3).
- **Impact:** 3.69:1 on white — passes AA large text only. Normal-size purple labels/text in light theme fail.
- **WCAG/Standard:** WCAG 2.2 SC 1.4.3 (AA).
- **Recommendation:** Darken `--chart-5` in light theme to ≥4.5:1 on white if it carries normal-size text; otherwise restrict its use to large text/icon contexts.
- **Suggested command:** `/impeccable colorize` / `/impeccable polish`.

### [P2] No keyboard-operations audit of popover/menu/combobox at runtime
- **Location:** `js/layouts/dashboard-layout.js`, `js/components/search-select.js`, `js/components/modal.js`, `js/components/filter-bar.js`.
- **Category:** Accessibility — Keyboard navigation / focus management (WCAG 2.1.1 Keyboard, 2.1.2 No Keyboard Trap, 2.4.3 Focus Order, 2.4.7, 2.4.11, 1.4.13 Content on Hover or Focus).
- **Impact:** Several popover/menu patterns (notifications, user menu, project menu, search-select combobox, filter-bar status group) carry ARIA roles/labels in code, but their keyboard behavior (Escape handling, focus trap, return focus on close, arrow-key navigation in listboxes, focus-visible on trigger while open) depends on Basecoat's built-in popover/dialog behavior, which I could not verify without a browser render. Code-level ARIA correctness does not guarantee keyboard UX.
- **WCAG/Standard:** WCAG 2.2 SC 2.1.1, 2.1.2, 2.4.3, 2.4.7, 2.4.11, 1.4.13.
- **Recommendation:** Open the app in a browser, tab through a dashboard page, open each popover/menu/combobox, and verify: focus moves into the popover, Escape closes and returns focus to the trigger, focus-visible is visible on the trigger and inside the popover, and focus is not trapped. Modal uses native `<dialog>` which handles escape/close well; verify Basecoat does not break it.
- **Suggested command:** manual browser walk-through (cannot be done from code alone); then `/impeccable polish` to fix anything found.

### [P2] Hover/active states rely on Basecoat CDN; no project-level guarantee
- **Location:** Project-wide — interactive components use `hover:` Tailwind variants and Basecoat `.btn`/`.badge`/`.dialog` classes; no custom `:hover`/`:active`/`:disabled` rules in project CSS.
- **Category:** Usability + Accessibility — state visibility (not a strict WCAG failure, but affects perceivability for low-vision and touch users).
- **Impact:** If Basecoat's CDN fails to load or its hover/active treatment is removed, interactive elements lose state feedback. Touch users also rely on active/pressed feedback.
- **WCAG/Standard:** Related to WCAG 2.4.7 and 1.4.13 indirectly; primarily a resilience/usability concern.
- **Recommendation:** Ensure Basecoat CDN is required (it is, in `index.html`) and that the page degrades gracefully if it fails. Consider a small fallback for `:hover`/`:active`/`:disabled` on buttons and inputs in project CSS so state is never fully absent.
- **Suggested command:** `/impeccable harden` / `/impeccable polish`.

### [P2] Status-badge color-alone semantics mitigated but not fully de-risked
- **Location:** `js/components/status-badge.js`.
- **Category:** Accessibility — Use of color (WCAG 1.4.1, A).
- **Impact:** The component already ships a text label for every status, which meets SC 1.4.1 at the component level. However, in data-table cells the label can be short ("IN", "OUT", "OK") and color is the fastest cue users get; a purely color-driven scan by a color-blind user is still possible for some codes.
- **WCAG/Standard:** WCAG 2.2 SC 1.4.1 (A) — mitigations present, low residual risk.
- **Recommendation:** Keep the label (already present). For status codes with ambiguous short labels, consider adding a small icon for the most common states (already done for positive states via `ICONS`). No urgent change; verify in a color-blindness simulator that labels remain distinguishable.
- **Suggested command:** `/impeccable polish` (verification).

### [P3] `text-primary` used on some large headings/labels where the contrast failure is mitigated by size
- **Location:** `js/pages/auth/login.js`, `js/components/steps.js`, `js/pages/inventories/adjustment-add-modal.js`.
- **Category:** Accessibility — Color contrast (WCAG 1.4.3).
- **Impact:** Where `text-primary` (#3bb047) appears on large text (≥18pt, or ≥14pt bold), the 2.80:1 ratio still fails because large-text AA threshold is 3:1 — so even large headings in primary green fail AA. The "Welcome to JOE Green" heading is `text-4xl`/`font-black` but is not `text-primary` (it uses default foreground, which passes), so that one is fine; watch for cases where a large text element does use `text-primary`.
- **WCAG/Standard:** WCAG 2.2 SC 1.4.3 (AA).
- **Recommendation:** Same primary-token darkening fix resolves this; verify each `text-primary` occurrence is either fixed by the token change or is large enough and reconfirmed after the change.
- **Suggested command:** `/impeccable colorize` / `/impeccable polish`.

### [P3] Missing explicit `lang`/`dir` audit beyond `index.html`
- **Location:** `index.html` declares `<html lang="en">`.
- **Category:** Accessibility — Language of page (WCAG 3.1.1), RTL readiness.
- **Impact:** Page language is declared — good. No RTL pages present. No issue, but worth confirming that no JS-injected page overrides `lang` without declaring direction.
- **WCAG/Standard:** WCAG 2.2 SC 3.1.1 (A).
- **Recommendation:** Keep as-is. If the app ever supports RTL, add the audit step for physical directional properties.
- **Suggested command:** none for now.

### [P3] Charts disable animations, but no global motion audit
- **Location:** `js/components/charts.js` sets `animations: { enabled: false }`.
- **Category:** Performance + Accessibility — motion.
- **Impact:** Positive: chart animations are off, reducing motion load and motion-sensitivity risk from charts. However, the rest of the UI may still have CSS transitions/animations (sidebar, dialogs, hover transitions, scroll-behavior) that are not under a reduced-motion guard.
- **WCAG/Standard:** WCAG 2.2 SC 2.3.3 (AA).
- **Recommendation:** Pair the charts' `enabled: false` with a global `prefers-reduced-motion` guard (see P0) so any other motion is also reducible.
- **Suggested command:** `/impeccable adapt` (motion) / `/impeccable polish`.

### [P3] Field float-label pattern relies on absolute positioning; verify focus-visible on the label/placeholder overlap
- **Location:** `js/pages/auth/login.js` and similar `.field.relative` + absolute label patterns.
- **Category:** Usability + Accessibility — label perception (not a strict WCAG failure).
- **Impact:** Label is placed absolutely over the input; on focus, Basecoat/tailwind may move or hide it. Ensure the label remains visible/legible and that the input's focus-visible is not obscured by the label.
- **WCAG/Standard:** Related to WCAG 2.4.7 / 1.4.3 indirectly.
- **Recommendation:** Verify in browser that on focus the label does not cover the input's focus indicator and that placeholder text (when used) is not the only label.
- **Suggested command:** manual browser check; then `/impeccable polish`.

---

## Patterns & Systemic Issues

1. **Color system is tokenized and used consistently, but the light-theme primary and muted tokens do not meet AA.** The failures are concentrated in a small set of tokens (`--primary`, `--primary-foreground`, `--muted-foreground`, badge tints), so a focused token pass fixes most of them.
2. **Focus visibility is not owned by the project.** The entire app's keyboard affordance depends on Basecoat's CDN treatment; there is no fallbacks in project CSS.
3. **Motion/a11y guard is absent.** No `prefers-reduced-motion` handling anywhere; charts opt out individually but the UI does not.
4. **ARIA is strong in core components, but keyboard behavior is partly delegated to Basecoat.** The markup is good; the runtime keyboard UX needs a browser verification pass.
5. **Dark theme is mostly AA-compliant; the light theme carries the contrast failures.** Dark theme's only flagged failure is the sidebar-primary-foreground pairing; light theme has multiple.

---

## Positive Findings

- **Token system is real and used.** Colors, sidebar, ring, chart palette all flow through CSS custom properties; dark theme is largely coherent.
- **ARIA in core components is good:** modal uses `aria-labelledby` + native `<dialog>`; search-select implements combobox/listbox with `aria-expanded`, `aria-activedescendant`, `aria-selected`; breadcrumb uses `<nav>` + `aria-label`; data-table pagination buttons have `aria-label` and `aria-current`; filter-bar group uses `role="group"` + `aria-label` and `aria-pressed`; sidebar is a `<nav>`; user/project menus use `role="menu"`/`menuitem` with `aria-expanded`/`aria-haspopup`; upload field has a real `<label>`.
- **Form validation is accessible:** `aria-invalid`, `role="alert"`, inline messages, `data-required`/`data-invalid` wiring, `novalidate` used intentionally with custom messages.
- **Content is product-accurate and labeled.** Status badges always carry a text label (not color-only). Empty states have text. Error messages name the problem.
- **Images mostly have alt text:** logo has `alt="JOE Green"`, decorative hero image has `alt=""`; image-zoom carries `alt` through to the modal.
- **Charts disable animations** — reduces motion load and motion-sensitivity risk from charts specifically.
- **Radio card selection uses a visible ring** (`has-[:checked]:ring-2 ring-primary`) — a positive focus/selection affordance in the order form.

---

## Recommended Actions (priority order)

1. **[P0] `/impeccable polish`** — add a themed `:focus-visible` ring in project CSS (or verify Basecoat provides one and document it). Verify keyboard focus visibility across buttons, inputs, links, pagination, menu triggers, combobox.
2. **[P0] `/impeccable adapt`** — add `prefers-reduced-motion` handling and audit/remove motion that can block focus/reading.
3. **[P1] `/impeccable colorize`** — re-tokenize light-theme `--primary` and `--primary-foreground` so both green-on-white and white-on-green pass AA (this single change fixes the primary button text, "Forgot Password?" link, active step indicators, and selected badges).
4. **[P1] `/impeccable colorize`** — fix light-theme `--muted-foreground` to ≥4.5:1 on white and on `--muted` background.
5. **[P1] `/impeccable colorize`** — fix badge outline contrast (raise tint or darken badge text, then re-measure each badge variant; ensure label text on the badge's immediate background passes 4.5:1).
6. **[P2] `/impeccable colorize`** — fix dark-theme `sidebar-primary-foreground` to a light color that passes on the dark sidebar.
7. **[P2] `/impeccable colorize`** — fix dark-theme destructive (and any other red-on-dark) to ≥4.5:1 for normal text.
8. **[P2] `/impeccable colorize`** — darken light-theme `--chart-5` if it carries normal-size text.
9. **[P2] Manual browser keyboard walk-through** — verify popover/menu/combobox keyboard behavior (focus entry, Escape, return focus, arrow keys, focus-visible), since Basecoat delegates this.
10. **[P3] `/impeccable polish`** — verify field float-label does not obscure input focus indicator; verify status-badge distinguishability in a color-blindness simulator.
11. **`/impeccable audit`** — re-run after fixes to confirm score improvement.

---

*End of report.*
