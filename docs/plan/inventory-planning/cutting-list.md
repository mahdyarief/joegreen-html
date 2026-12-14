# Cutting List (new — PRD-08)

New screen under **Plan Management**. Requirement: PRD-08 in [workflow/requirement.md](../../../workflow/requirement.md). Route `/plans/cutting-list`, page `js/pages/plans/cutting-list.js`, data from processed plans in `js/api/production-plannings.js` (`cuttingList`, `buildCuttingList`). Built 2026-12-05. Change log: [requirement-changes.md](../requirement-changes.md).

Check: `scripts/inventory-check.mjs`, `scripts/inventory-render-check.mjs`.

## PRD-08 Cutting List (new) — Gap

- [x] **PRD-08.1** New route and page `/plans/cutting-list` with filters: production date, yard, shift.
  Where: new `js/pages/plans/cutting-list.js`, `js/routes.js`, menu (task MENU.4). Done when: the page opens.
- [x] **PRD-08.2** Mock API `cuttingList({ date, yardId, shift })`: from processed plans, group bundles by lane →
  lane, Product ID / type, length, pieces, customer.
  Where: `js/api/production-plannings.js`. Done when: it returns rows for a seeded plan.
- [x] **PRD-08.3** Table: lane, Product ID / type, length (mm), pieces, customer (optional), and blank columns
  "Actual cut" and "Shortfall" for handwriting.
  Show the lane within the selected yard as `L03`. The note under the table explains SHORT as the planned pieces still uncut.
  The Production List displays pieces. Bundle counts and QR quantities are visible in the production plan.
  Show multiple customers on one cutting row as a bulleted list in the Customer column.
  Done when: all lanes of the yard / shift show on one page.
  ~~Struck 2026-12-05~~ Restored 2026-12-05: the Excel is reference only; the meeting's row-per-lane layout stands.
- [x] **PRD-08.4** Header: yard, shift, production date, **total concrete m³**, print date and time.
  The production date appears in the Start / End column on screen and in print (2026-12-11).
  Show individual flags for the X1, X2 and X3 panel types present in the shift, plus G40 when another type is present.
  Where: m³ from `production-planning-volume.js` (`summarizeConcreteVolume`). Done when: m³ equals the plan's
  volume.
  Verified 2026-12-08 with split-lane sources. Each lane uses its allocated pieces, so the total matches Production
  Planning and the Production Plan Report for the same shift and yard.
- [x] **PRD-08.5** Empty state when no processed plan exists for the filters.
  Done when: a clear message shows, not a blank table.
- [x] **PRD-08.6** Print stylesheet: A3 landscape, readable text, no sidebar or buttons.
  Where: `css/` print rules. Done when: the browser print preview fits the configured lanes across the A3 page.
  ~~Struck 2026-12-05~~ Restored 2026-12-05: the Excel is reference only.
- [x] ~~**PRD-08.7** (2026-12-05) Packing list tab with bundle counts, QR, customer and A4 printing.~~
  Struck 2026-12-11 when the user removed the tab. The production plan retains bundle details and QR actions.
- Historical result 2026-12-05 (PRD-08.7): the former tabs were **Cutting List | Packing List** (`?view=packing`). Packing rows per
  lane x customer x product: sales order, length, bundles, PCS, packing (e.g. `7 × 6 pcs`), QR ready / bundles, blank
  PACKED column. Header: bundles, QR ready, printed time, **Print QR Labels** (reuses `lib/bundle-qr-sheet.js`, all
  ready QR of the slot grouped by lane). Data: `buildPackingList` in `js/api/production-plannings.js`, same slot rule
  as the cutting list (`slotPlans`). Check in `inventory-check.mjs`: bundle totals equal the cutting list, packing
  breakdown adds up to PCS, QR list matches. Browser (:54316, YARD-1, 5 Dec, Day): 8 rows, 28 bundles, 25 QR ready;
  Print QR Labels: the tab stopped answering right after the click (most likely the print dialog); the sheet itself was not seen.
  Mock fix: `WITHOUT_SO` sources no longer carry an SO code (`js/mock/production-plannings.js`); rows without SO show
  "Stock".
- [ ] ~~**PRD-08.8** *(proposed)* Re-cutting and re-packing lists with the same layout, listing only pieces to recut /
  repack. Done when: confirmed in review, then built.~~ Struck 2026-12-10: unconfirmed proposal, outside prototype scope.
- [x] **PRD-08.9** Link to the cutting list from a processed plan (plan detail and plan report).
  Where: `production-planning-detail.js`, `production-plan-report-list.js`. Done when: the link opens the list
  pre-filtered.
  Added 2026-12-08. The **Production Plan Report** button on the Cutting List opens the report for the selected
  date, yard and shift. The button is hidden when printing.

### Proposed 2026-12-05 from the Excel cutting list (reference only; build after review confirms)

- [ ] ~~**PRD-08.10** Matrix table: one row per order line (client, project, PO, SO, panel type, Product ID, length,
  thickness, diameter, wire, total pieces) × one column per lane of the yard (all lanes, empty ones shown). Total
  pieces = sum of the lane cells. **Open (Q21)**; default is the meeting's row per lane, so this task waits.~~
  Struck 2026-12-06: Q21 decided row per lane; show the mock to Akhma at the next review.
- [ ] ~~**PRD-08.11** Lane header rows from yard configuration: lane no., thickness, machine (BLOCK / W30 / W45 / 2IN1),
  net casting length, note. Where: `js/mock` yard data / `api/yards` (add `machine`, `netLengthM` if missing).
  Q22 decided 2026-12-06: net casting length per lane in Yard Configuration (today
  `capacityMeters`), maintained by admin / planner.~~ Struck 2026-12-10: proposed Excel detail, outside prototype scope (cutting list already verified by PRD-08.1–08.30).
- [ ] ~~**PRD-08.12** Per line: packing instruction from the bundle rule (e.g. "3 + 3 per bundle") and number of bundles;
  a line split across POs or stock lists each reference with its pieces (parts add up to the total).~~ Struck 2026-12-10: proposed Excel detail, outside prototype scope (covered by PRD-08.7 / PRD-08.25).
- [ ] ~~**PRD-08.13** Footer per lane: metres used = Σ length/1000 × pieces, balance = net length − used (red if < 0);
  totals: pieces per thickness, m³, bundles / QR. Add an assert-based check for these sums in
  `scripts/inventory-check.mjs` (the Excel got them wrong: lanes 1 and 20–30 missing on M1).~~ Struck 2026-12-10: proposed Excel detail, outside prototype scope (totals covered by PRD-08.26).
- [ ] ~~**PRD-08.14** Print: A4 landscape, at most 2 pages per yard, "page x of y", header (date, shift, yard, plan codes,
  m³, printed at, prepared by), blank floor rows per line (Actual, Reject lifting, Reject storing, Storing row), and the
  sign-off row (Planner, Production Leader, Marking, Cutting, Lifting, Packing, Storage, QA/QC, Administration).~~ Struck 2026-12-10: proposed Excel detail, outside prototype scope (A4 landscape print covered by PRD-08.20–08.30).
- [ ] ~~**PRD-08.15** **Open (Q23)** key in the returned form (actual / rejects / storing row) on the web. Default: not in
  the mockup.~~ Struck 2026-12-10: not in mockup, outside prototype scope.

## Decision 2026-12-05 (open question 7): m³ formula and density

- [x] **PRD-08.16** (2026-12-09, mock) m³ = Σ (dry weight per m² × width × length × pieces) ÷ density of the panel type,
  density read from the MD-06 setting, not from code. Implemented in `js/pages/inventories/production-planning-volume.js`
  and verified in `scripts/journey-0-integration-check.mjs` and `scripts/inventory-render-check.mjs`.
  (`js/api/settings.js`) instead of `concreteDensityKgPerM3` on the product. Done when: changing a density in Settings
  changes the m³ of a new plan and its cutting list.

## Client feedback 2026-12-06 (packing instruction)

- [x] **PRD-08.17** (2026-12-06, mock) Show the packing instruction per line. Q29 decided 2026-12-06 that the
  planner enters it on the plan line. Updated 2026-12-11. The Production List shows the saved
  Packing Option text on screen and in print.
- [x] ~~**PRD-08.18** (2026-12-07, mock) Show the number of bundles at each planned size in Packing Plan, with total
  pieces and the Standard or Special instruction. Different item codes or lengths stay on separate rows.
  View bundles shows each QR and its planned pieces. The printed list includes the grouped packing plan.~~
  Struck 2026-12-11 when the user removed the tab.
- [x] **PRD-08.19** (2026-12-07) In Journey 1.4, show both lengths under the same Product ID and lane, longest first.
  The plan's Bundles tab shows a separate bundle and item code for each length.
- [x] **PRD-08.20** (2026-12-07) Journey 1.4 shows 13 bundles across seven lanes. The 500 mm `ZX1006407600XXXXN00` row shows two 12-piece bundles and one 4-piece bundle with individual QR codes.
- [x] **PRD-08.21** (2026-12-07) Cutting List reads the saved concrete volume limit from Concrete Density and flags overtime when the yard's planned volume for that shift exceeds it. Default 80 m³.
- [x] **PRD-08.22** (2026-12-07) The `PX1006407600XXXXV30` rows in Journey 1.4 use Standard, with one bundle of 12 pieces and one QR per length. The plan note field is available for actual special instructions.
- [x] **PRD-08.23** (2026-12-07) Journey 1.4 shows a Special instruction to set aside a four-piece stock bundle for replacement of broken panels. The example follows the spare stock case in §4 of the requirements and uses one QR.
- [x] ~~**PRD-08.24** (2026-12-07) View bundles expands a table directly below the packing row. It shows the QR code,
  customer and Sales Order when assigned, planned pieces, and QR status for each bundle. Hide bundles collapses
  the table. The parent row gives the lane, product, length, item code, and packing instruction.~~
  Struck 2026-12-11 when the user removed the tab. Source: [transcript at 1:20:11](../../../workflow/transcript.md#L62)
  and [client feedback at 11:54](../../../workflow/feedback/client%231.md#L6).

### Requirement changes — 2026-12-07 WhatsApp PDF review

- [x] **PRD-08.25** (2026-12-07) Add a blank Machine No. column to the PDF. Label the item code below the product
  name. Show the plan's special notes or Standard in Packing. For a grouped row, show the pieces each note applies
  to alongside any Standard pieces.
- [x] **PRD-08.26** (2026-12-07) Show concrete m³ by recorded panel type in the Cutting List summary. Totals use the
  processed plan's volume inputs and saved density.
- [ ] ~~**PRD-08.27** Use an optional mix code to group volume subtotals.~~ Struck 2026-12-08 after the user
  clarified that the feedback refers to the different product types covered by PRD-08.26.

### Requirement changes — 2026-12-08 Cutting List review

- [x] **PRD-08.28** (2026-12-08) Show Machine No. beside Lane in the web table and group the shift, planned cut,
  concrete volume against the limit and concrete volume by panel type in a compact summary.
  Updated 2026-12-11. The horizontal summary is visible on screen and in print with Lane, DIA (mm), Thick (mm),
  and Wire as rows. The detail starts with Lane, Panel Type, DIA (mm), Wire / Non, and Machine No. / Operator.
  Thick (mm) is available in the summary. Actual Cut and Short follow PCS on detail rows. The table omits
  lane subtotals. Updated 2026-12-14. Both tables show **WIRE KECIL** and **WIRE BESAR** in bold uppercase on screen and in print.
  Detail columns are centred except Customer and Packing, which align left.
  In both tables, the solid flag represents a diameter of 0 mm on screen and in print.
  The team layout labels the existing lane summary **Supervisor**, and groups the existing detail columns under
  **Marking & Cutting** and **Packing & QR Labelling**. Packing shows the saved option text. Bundle previews
  are available in the production plan's Bundles tab.
  Both team headings match the Supervisor heading size. A heavier frame defines each table on screen and in print.
  The **Customisation** row below Wire shows each lane's optional note from Production Planning.
- [x] **PRD-08.29** (updated 2026-12-11) Format the Production List as an A3 landscape worksheet with a print timestamp,
  a shaded table header, page numbers and writing lines for Machine No., Actual Cut and Short. Repeat the header
  when the rows span multiple pages. Source: [WhatsApp feedback](../../../workflow/feedback/wa-feedback.md).
  **Print A3** uses every configured yard lane across the Supervisor summary,
  including lanes without planned cuts, and compacts the grid for wide yards.
- [x] **PRD-08.30** (2026-12-08, mock) Compact the floor sheet for 11 or more rows. Verified one A4 PDF with 20 sample
  lanes, including long customer names and shared lanes, with write-in columns retained.
- [x] **PRD-08.31** (2026-12-11) Flag lengths up to 500 mm as Block. Both tables show a small Block label below
  the lane number. The wire field shows the wire code or a dash. Verified at the 500 mm boundary
  in `scripts/inventory-render-check.mjs`. The M2 Day sample for 28 December includes three 500 mm W30 pieces in
  lane M2-02, alongside its longer W30 cuts. M2-01 shows the non-wired Block case.
- [x] **PRD-08.32** (2026-12-11) Colour each Supervisor lane column green for OPC or orange for GGBS, with both
  names in the legend on screen and in print. The M2 Day sample on 28 December uses OPC for lanes 01–14 and
  GGBS for lanes 15–32.
  The M2 Night sample on 31 December uses OPC in lanes 01–04 and GGBS in lanes 05–08.
- [x] Show Standard and Special Instruction in both lists for `PP-20261230-010`, M2 Night on 31 December.
  The simulated double-packing note applies to the 4,600 mm T45 line across lanes 01 and 02.
  Each lane has three bundles of three pieces for that line. The 5,500 mm T45 line uses Standard.
