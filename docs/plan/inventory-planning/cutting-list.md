# Cutting List (new — PRD-08)

New screen under **Plan Management**. Requirement: PRD-08 in [workflow/requirement.md](../../../workflow/requirement.md). Route `/plans/cutting-list`, page `js/pages/plans/cutting-list.js`, data from processed plans in `js/api/production-plannings.js` (`cuttingList`, `buildCuttingList`). Built 2026-12-05; menu entry sits under Inventory until the MENU.4 regroup; link only from plan detail and Plan Report list (not report detail yet). Change log: [requirement-changes.md](../requirement-changes.md).

Check: `scripts/inventory-check.mjs`, `scripts/inventory-render-check.mjs`.

## PRD-08 Cutting List (new) — Gap

- [x] **PRD-08.1** New route and page `/plans/cutting-list` with filters: production date, yard, shift.
  Where: new `js/pages/plans/cutting-list.js`, `js/routes.js`, menu (task MENU.4). Done when: the page opens.
- [x] **PRD-08.2** Mock API `cuttingList({ date, yardId, shift })`: from processed plans, group bundles by lane →
  lane, Product ID / type, length, pieces, customer.
  Where: `js/api/production-plannings.js`. Done when: it returns rows for a seeded plan.
- [x] **PRD-08.3** Table: lane, Product ID / type, length (mm), pieces, customer (optional), and blank columns
  "Actual cut" and "Shortfall" for handwriting.
  Done when: all lanes of the yard / shift show on one page.
  ~~Struck 2026-12-05~~ Restored 2026-12-05: the Excel is reference only; the meeting's row-per-lane layout stands.
- [x] **PRD-08.4** Header: yard, shift, production date, **total concrete m³**, print date and time.
  Where: m³ from `production-planning-volume.js` (`summarizeConcreteVolume`). Done when: m³ equals the plan's
  volume.
- [x] **PRD-08.5** Empty state when no processed plan exists for the filters.
  Done when: a clear message shows, not a blank table.
- [x] **PRD-08.6** Print stylesheet: one A4 page, large readable text, no sidebar or buttons.
  Where: `css/` print rules. Done when: browser print preview fits lanes 1–20 on one A4 page.
  ~~Struck 2026-12-05~~ Restored 2026-12-05: the Excel is reference only.
- [ ] **PRD-08.7** Packing list tab: per lane, number of bundles / QR and customer name; prints on A4 with the QR
  labels.
  Where: same page; reuse `lib/bundleQrSheet` / `downloadBundleQrSheet`. Done when: counts match the plan's QR.
- [ ] **PRD-08.8** *(proposed)* Re-cutting and re-packing lists with the same layout, listing only pieces to recut /
  repack. Done when: confirmed in review, then built.
- [x] **PRD-08.9** Link to the cutting list from a processed plan (plan detail and plan report).
  Where: `production-planning-detail.js`, `production-plan-report-detail.js`. Done when: the link opens the list
  pre-filtered.

### Proposed 2026-12-05 from the Excel cutting list (reference only; build after review confirms)

- [ ] **PRD-08.10** Matrix table: one row per order line (client, project, PO, SO, panel type, Product ID, length,
  thickness, diameter, wire, total pieces) × one column per lane of the yard (all lanes, empty ones shown). Total
  pieces = sum of the lane cells. **Open (Q21)**; default is the meeting's row per lane, so this task waits.
- [ ] **PRD-08.11** Lane header rows from yard configuration: lane no., thickness, machine (BLOCK / W30 / W45 / 2IN1),
  net casting length, note. Where: `js/mock` yard data / `api/yards` (add `machine`, `netLengthM` if missing).
  **Open (Q22)** who maintains net length.
- [ ] **PRD-08.12** Per line: packing instruction from the bundle rule (e.g. "3 + 3 per bundle") and number of bundles;
  a line split across POs or stock lists each reference with its pieces (parts add up to the total).
- [ ] **PRD-08.13** Footer per lane: metres used = Σ length/1000 × pieces, balance = net length − used (red if < 0);
  totals: pieces per thickness, m³, bundles / QR. Add an assert-based check for these sums in
  `scripts/inventory-check.mjs` (the Excel got them wrong: lanes 1 and 20–30 missing on M1).
- [ ] **PRD-08.14** Print: A4 landscape, at most 2 pages per yard, "page x of y", header (date, shift, yard, plan codes,
  m³, printed at, prepared by), blank floor rows per line (Actual, Reject lifting, Reject storing, Storing row), and the
  sign-off row (Planner, Production Leader, Marking, Cutting, Lifting, Packing, Storage, QA/QC, Administration).
- [ ] **PRD-08.15** **Open (Q23)** key in the returned form (actual / rejects / storing row) on the web. Default: not in
  the mockup.

