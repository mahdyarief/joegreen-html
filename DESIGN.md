---
name: JOE Green back office
mode: Operate
stack: Basecoat UI 1.3.0 + Tailwind browser 4.1.11 (CDN), plain ES modules
tokens:
  font: { sans: "DM Sans" }
  color:
    light: { background: "#ffffff", body: "#fbfbfb", foreground: "#0c0c26", muted: "#f8f8f8", muted-foreground: "#777682", border: "#ececec", input: "#d3d3d8", primary: "#3bb047", primary-foreground: "#ffffff", table-header: "#f4f6f4", table-header-foreground: "#4d4d5c", table-stripe: "#fafafa", status-lime: "#a5c300", sidebar: "#27273e", sidebar-foreground: "#9999a4" }
    dark: { background: "#161622", body: "#11111b", card: "#1d1d2e", foreground: "#f4f4f5", muted: "#27273e", muted-foreground: "#b4b4bc", border: "#3f3f50", primary: "#4cc458", table-header: "#222233", table-header-foreground: "#c4c4cc" }
    chart: ["#3bb047", "#3ab049", "#f5a524", "#00a9ff", "#8c61ed", "#ec4899"]
  spacing: { unit: 4px, section-gap: 16px, max-gap: 24px, page-x: 24px, page-x-mobile: 16px }
  size: { header: 56px, title-row-max: 56px, sidebar: 17rem, control: 36px, table-row: 36-40px, print-row: 28px }
  radius: Basecoat defaults (rounded-lg cards, rounded-md inputs)
source-of-truth: css/theme.css (tokens), index.html (@theme), js/components (patterns)
---

# DESIGN.md: JOE Green back office

Rules for anyone, human or AI agent, building a screen in `fe-html`. They come from the 2026-12-05 client review
(`workflow/transcript.md`): the yard and planning staff asked to see **the necessary information at once**, not cards,
tooltips and integration fields. These rules **override pixel parity with `fe-feat-166`** where the two conflict.

## Overview

Mode is **Operate**: staff complete a task (plan a shift, check a lane, cut, scan, adjust) on a 1440×900 office screen
or on an A4 printout in the yard. Success is scan speed: the answer is in the first viewport, in one table, in the
words the yard uses. Premium here means quiet and exact: brand green only on actions, links and the current
state; everything else is neutral, aligned and consistent. The dark sidebar is the one brand surface.

## Colors

- Use tokens only (`bg-primary`, `text-muted-foreground`, `bg-table-header`, `var(--chart-n)`). Never raw hex in pages.
- Green = primary action, links, active nav and selection. Table headers are neutral (`bg-table-header
  text-table-header-foreground`, `text-xs font-semibold tracking-wide`). Destructive red = over capacity, errors, irreversible actions.
- Chart colors identify plans or sources (`sourceColorIndex`). Never use them for status.
- Status uses `statusBadge` (`components/status-badge.js`): one style app-wide, a soft tint + tone dot + label
  (`.status-badge` in `css/components.css`, `--tone` = a chart/destructive token). Add enums to its map; never hand-roll
  a badge. Text is mixed toward the foreground so amber/lime stay readable.

## Typography

- DM Sans everywhere. Page title `text-xl font-bold`; section heading `text-base font-bold`; body and tables `text-sm`;
  secondary info `text-xs text-muted-foreground`.
- Links: `text-primary underline` (offset 3 px, set globally). Never black underlined links.
- Numbers: `tabular-nums` (global for table cells), right-aligned in tables. Show the unit in the header (`LENGTH (mm)`, `m³`), not every cell.
- Percentages have no decimals (`120%`). Volumes 2 decimals (`5.76 m³`). Counts with thousands separators.

## Layout

| Element | Rule |
|---|---|
| Top header | 56 px (`h-14`) |
| Sidebar | `--sidebar-width: 17rem`; groups `min-h-10 px-4`, links `min-h-9 px-3 font-medium`, labels wrap, never ellipsis |
| Controls | inputs, selects and filter controls `h-9` (36 px); search icon `size-4` at `left-3` |
| Page title row | ≤ 56 px; holds title, filters and primary action on one row (`pageTitle({ action })`) |
| Page padding | `p-4 lg:px-6` |
| Section spacing | `gap-4`; never more than `gap-6` |
| Table rows | 36–40 px (`px-3 py-2`, set in `components/data-table.js`) |
| Metadata block | ≤ 1 line or 80 px; the rest goes in `<details>More details</details>` |

The primary data (the table the user came for) must start above the fold at 1440×900, ideally by y ≈ 200 px.

## Elevation & Depth

Flat. One border (`border`) and Basecoat `card` for a table container. No shadows on cards inside cards, no nested
cards, no decorative gradients.

## Shapes

Basecoat defaults: `rounded-lg` for cards and tables, `rounded-md` for inputs and buttons, `rounded` for inline bars.

## Components

Reuse before writing. Shared pieces:

- `components/page-title.js` `pageTitle({ title, backUrl, action })`: title row; filters go in `action`.
- `components/data-table.js` / `pages/inventories/inventory-ui.js` `table()`: every list. `controls()`, `input()`,
  `select()` for URL-synced filters; `loading()`, `errorBlock()` for states.
- Dropdowns use Basecoat `select`. Use a native `select.select` for fixed choices. For searchable choices
  use `components/search-select.js` for native options, including multiple selections, or
  `components/async-search-select.js` for fetched options. Both use the shared Basecoat select trigger.
- **Summary line**: `flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm` with `label <strong>value</strong>` pairs
  (see plan detail overview, Plan Report, Cutting List). Use it instead of a `dl` grid of 10+ fields.
- **Inline usage bar** in a table cell: `h-2.5 w-32 rounded bg-muted` with segments, then `NN%`, then a destructive
  `Over` badge above 100 % (`production-plan-report-list.js`).
- **Merged cells**: primary value + `text-xs text-muted-foreground` line (truncate long ones with `title`). The
  order list merges 12 source columns into 7 this way. Cells are vertically centred.
- **Choice tiles** instead of picture cards: `grid gap-3 sm:grid-cols-2 xl:grid-cols-4`, each a bordered `label`
  with radio, small image and two text lines; checked = `border-primary bg-primary/5` (truck picker in Create Order).
- **Print**: add a page class (e.g. `.cutting-list`) and rules in `css/print.css` (`@page { size: A4 }`); hide the
  shell with `print:hidden` while printing (see `pages/plans/cutting-list.js` `printPage`).

## Do's and Don'ts

1. **Do** use the 4 px scale: `gap-4` between sections, never above `gap-6`; page padding `px-6`.
2. **Do** keep table rows 36–40 px (print 28 px). One value per cell; secondary info as `text-xs muted` in the same cell.
3. **Do** keep the header ≤ 56 px and the title row ≤ 56 px with title, filters and primary action together.
4. **Do** put the primary data above the fold at 1440×900; metadata ≤ 1 line or 80 px.
5. **Don't** use a card per item for picking or listing; use a table, radio group or select.
6. **Don't** show more than 9 table columns by default; move the rest to an expand row or detail.
7. **Don't** use more than 2 ⓘ tooltips per screen. Rename the label instead of explaining it.
8. **Don't** show integration jargon by default (BC, PO TYPE, GAP, Occupancy, Panel Line). Say Lane, Product, Length,
   Pieces, Bundles, m³, Order Line. BC fields belong in "More details".
9. **Do** show percentages without decimals; mark over-capacity with a destructive `Over` badge, not color alone.
10. **Do** give anything read away from the screen (cutting list, packing list, QR) a one-page A4 print layout.
11. **Do** default filters to something useful (today, current shift, first yard). Never open on an empty page; an
    empty result says why and what to change.
12. **Don't** use Unicode glyphs (‹ › ✓) as icons; use `lib/icons.js`. **Don't** use saturated fills for headers or
    inactive states.

Client words to design for: "he needs the necessary information", "one page per yard per shift", "how many m³ this
shift" (about 80 m³ is the normal limit).
