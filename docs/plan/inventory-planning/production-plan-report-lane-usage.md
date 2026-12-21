# Production Plan Report — Lane Usage by Shift

Status: Implemented in the mock.

## Goal

Give planners a yard-wide view of lane capacity for one production due date and one shift. Use the same physical lane identity and shift values as [Production Planning shifts](production-planning-shifts.md). Scope is `fe-html` and its in-memory mock API.

## Filters and results

- **Production Due Date** is a single date in Asia/Singapore.
- **Shift** is a single choice between **Day** and **Night**.
- **Yard** is a single yard. Load lane usage only when a valid date, shift, and yard are selected.
- Group the results by physical lane (`BcResourceId`) in the selected yard. Aggregate matching production plans by exact due date and shift. Treat legacy plans with no shift as Day.
- Show Lane, Capacity (m), and Usage (%). Show the length in metres behind the usage percentage so users can compare it with capacity. Show a separate empty state if the selected yard has no lane configuration.

## Usage definitions

- **Occupancy** is the sum of allocated bundle pieces × panel length across processed plans in the selected slot, including Extra. It reflects the plan even after stock-in and is useful for historical reporting.
- **Capacity** is the configured lane capacity per shift. Compute percentages using millimetres before converting length to metres for display.

## Report layout

- Lane Usage is the main Production Plan Report view. The date defaults to today in Singapore and shift defaults to Day. The user selects a yard.
- Show all configured yard lanes. A lane with capacity and no matching plan has 0% usage. Show N/A for capacity-dependent values when capacity is missing or zero.
- Show total planned length in metres above the table. Sum the lane allocations for the selected date, yard and shift.
- Show the plan code and status once above the lane table for one distinct plan ID. Omit plan identity when there are no allocations. Keep the Plan / Status column only when multiple IDs share a legacy slot.
- Draft allocations reserve capacity. Keep draft length separate from processed totals. Only users with update permission can open the Draft editor.
- **Size (mm)** shows the assigned product's thickness × diameter from its planning snapshot. `PS10064076003000W30` shows `100 × 64`.
- In Table, list each item in **Product · Length · PCS** as a separate bullet with the length in mm and the quantity in pcs in parentheses.
- Select a lane to open its Production Plans and Sales Orders. Show PCS, bundles, and planned metres allocated to that lane, plus separate entries for Extra and Product Without Sales Order.
- The Processed summary link opens Stock In & Validation. The lane dialog link also highlights the selected physical lane. The back link restores the report date, shift and yard. Select today's date and YARD-1 to compare the Day and Night mock allocations.

## Acceptance criteria

- Selecting the same date and yard with Day and then Night shows the two independent sets of allocations. Plans from another date or yard never contribute.
- Two processed plans on the same lane in the same slot are aggregated. Drafts do not contribute to processed totals.
- Usage uses bundle pieces × panel length, including Extra, and matches the capacity units. Missing or zero capacity never produces a divide-by-zero result.
- Stock In and gap validation do not change the report occupancy. Historical slots still show their original allocations.

## Bundle QR printing

- From the plan report, select **View Bundle QR** on a lane to see each bundle label, its generation status, and print status.
- **Print Lane QR** and **Download Lane QR** include printable labels in that lane. The same actions for **All Lanes** group printable labels by lane for the selected production plan.
- Bulk downloads are standalone, print-ready HTML files with embedded QR codes. The browser print dialog can save them as PDF. Starting a download marks the exported labels as printed in the mock.
- After printing, confirm **Mark as Printed**. Both printing and downloading update exactly the labels included in the action. Lane counts reflect those confirmations. Print status is stored in the current mock session.

## Lane status lifecycle

Status: Implemented in `fe-html`. In YARD-1 for today’s Day shift, open the plan whose code ends in **-023** from L01. L01, L02, L03, L04, L05, and L07 demonstrate QR Generated, QR Printed, On Checking, Completed, Not Completed, and QR Not Generated, respectively.

| Lane status | When to show it |
| --- | --- |
| **QR Generated** | The lane has generated bundle QR codes, no labels marked as printed, and no bundles that have entered stock. The bundle list continues to show any labels that are still **Not Generated**. |
| **QR Printed** | At least one bundle QR is marked as printed after a download or print confirmation, and no bundles have entered stock. A partial print shows the exact printed count alongside the status. |
| **On Checking** | At least one bundle has been stocked in and at least one remains outstanding. Enable the existing **Validate Lane** action according to its current rules. |
| **Completed** | All planned bundles have been stocked in. If the first Stock In covers the whole lane, go directly to **Completed**. |
| **Not Completed** | The existing **Validate Lane** flow closes the lane with an outstanding gap. Keep the current gap handling and return of eligible Sales Order quantities. |

Derive the status for each lane independently within its production plan. Treat **QR Printed** as the label export milestone. A download marks its labels when the browser starts the download. Print marks its labels after confirmation. Opening or canceling the print dialog leaves the status unchanged. Bulk actions update only lanes with labels included in the export.

If every bundle QR is still pending generation, show **QR Not Generated** until the first label is generated. Once Stock In has started, stock and validation outcomes take precedence over print status. Previously stocked bundles count even when older records have no print record. Stock Out after the first Stock In does not move the lane back to a QR status. The report header should show a pre-stock QR state when no lane has started Stock In. Use **QR Printed** when at least one lane has a label marked as printed, **QR Generated** when any QR exists but none have been printed, and **QR Not Generated** when all labels are pending. After any lane starts Stock In, retain the existing report-wide completion rules and keep **Validate Lane** tied to each lane's own activity.

### Status acceptance checks

- Open a processed lane with generated QR codes and zero Stock In. Expect **QR Generated** and no **Validate Lane** action.
- Download or confirm printing for one lane. Expect **QR Printed** only on that lane. Canceling print leaves all lane statuses intact.
- Stock in one of several bundles. Expect **On Checking** and enable **Validate Lane**. Reprinting does not move the lane backward.
- Stock in every bundle to reach **Completed**, or validate the remaining gap to reach **Not Completed**. Verify that a single-bundle lane reaches **Completed** on its first Stock In.
