# Journey 1 · Order to delivery

Part of [Guided journeys](README.md). The scenario list reads the main flow from `js/tour/order-to-delivery.js` and the alternatives from `js/tour/order-to-delivery-scenarios.js`. The [requirements](../../../workflow/requirement.md) define the acceptance criteria.

| # | Chapter | Persona · signed in as | App | Ends when | Source |
|---|---|---|---|---|---|
| 1.1 | Customer creates an order | Customer Creator | Web | Day delivery with a required PO, two lengths of XS Panel 2 and under-load confirmation is submitted | ORD-01–06, ORD-08 |
| 1.2 | Customer approver reviews the order | Customer Approver | Web | Approved order is sent to Sales/Admin | §3 step 1, Order History |
| 1.3 | Confirm the order and plan its released lines | Sales / Planner · Admin | Web | Select Night and allocate the 550 mm and 500 mm panels to YRD-J L02, with one QR per length | PRD-01–08, SYNC-01 |
| 1.4 | Review the cutting and packing lists | Planner · Admin | Web | Review five Product IDs across seven lanes, two lengths on L02, and a packing row with three bundles in two sizes | PRD-03, PRD-08 |
| 1.5 | Scan a plan bundle into stock | Packer · Warehouse | Mobile | Find the web plan, scan one bundle, then close its completed receipt | INV-01, SYNC-01, SYNC-02 |
| 1.6 | Validate the lane and return unused pieces | Planner · Admin | Web | Review the stock-in count, invalidate the other QR and return its pieces to the SO | PRD-09, INV-03, SYNC-06 |
| 1.7 | Scan the plan bundle out for delivery | Picker · Warehouse | Mobile | The cancelled QR is declined and the stocked bundle has a completed Stock Out receipt | INV-05, SYNC-07, SYNC-08 |
| 1.8 | Validate and submit a weekly Bulk Order | Customer Creator | Web | Correct the date, PO, load cap, panel length and overload, then submit three separate orders | ORD-01–06, ORD-08 |
| 1.9 | Duplicate loads | Customer Creator | Web | The system multiplies the entered quantities across three loads and saves one order | ORD-03–05 |
| 1.10 | Individual loads | Customer Creator | Web | One order preserves the combined quantities entered for three loads | ORD-03–05 |
| 1.11 | Collect panels and accessories on different dates | Customer Creator | Web | Review and submit a distinct date for each eligible product category | ORD-07 |
| 1.12 | Request a correction | Customer Approver | Web | Revise records a reason and returns the order for correction | §3 |
| 1.13 | BC quantity shortage | Admin | Web | Review the shortage and leave the order pending confirmation | PRD-01 |
| 1.14 | BC line mapping required | Admin | Web | See the BSO line mapping issue before a confirmation can proceed | PRD-01 |
| 1.15 | BC availability check unavailable | Admin | Web | See the retryable availability error | PRD-01 |
| 1.16 | BC confirmation fails | Admin | Web | See the failed confirmation status without releasing the order | PRD-01 |
| 1.17 | Save and reopen a plan draft | Admin | Web | Reopen the draft from the list with Night and the SO line selected | PRD-06 |
| 1.18 | Stock in a short bundle | Warehouse | Mobile | Review 6 planned PCS, enter 5 packed PCS and give a reason | INV-02, SYNC-05 |
| 1.19 | Stock in a bundle with extra pieces | Warehouse | Mobile | Review 6 planned PCS, enter 7 packed PCS and give a reason | INV-02, SYNC-05 |
| 1.20 | Reject unknown and duplicate QR codes | Warehouse | Mobile | Reject the invalid scans and stock in one eligible legacy QR | INV-01, SYNC-02 |
| 1.21 | Retry failed BC production output | Admin | Web | Post the existing output entry to its Production Order without a repeat stock movement | INV-01, SYNC-10 |
| 1.22 | Undo an incorrect scan | Admin | Web | Record a reason and post a compensating movement | INV-01, §7.1 |
| 1.23 | Trace a shortfall in Planning Monitor | Admin | Web | Expand the allocation and see the returned piece and quantity remaining to plan | INV-02, PRD-02 |
| 1.24 | Review a closed SO audit record | Admin | Web | Find the order under Closed and open its audit history | PRD-02 |
| 1.25 | Trace a scan in Scan History | Admin | Web | Find the bundle, actor, quantity and reference with date and user filters available | INV-01 |
| 1.26 | Correct packed pieces on the web | Admin | Web | Use the normal Stock In summary to record 5 PCS and a reason | INV-02, SYNC-05 |

Use **Next chapter** through 1.1–1.7 to carry the order, plan and stock movements in the same browser tab while switching roles and apps. Start any alternative independently from the list. Setup stages its prerequisites through the mock APIs. The guide uses the Free Use controls, including the scanner, and both modes apply the same validation and data changes.

Chapter 1.4 uses the same yard, date and shift as the Sales Order plan. It stages a second processed plan for another released Sales Order and stock. The Cutting List has 11 rows and 96 pieces across five Product IDs and seven lanes. On L02, 12 pieces of XS Panel 2 at 550 mm precede 12 pieces at 500 mm.

The Packing List has 13 bundles, including one standard 12-piece bundle per XS Panel 2 length on L02. On L04, the 28 pieces of 500 mm X3 Panel 6 are packed as two bundles of 12 and one bundle of 4. Each bundle has a separate QR.
On L01, a four-piece XS Panel 3 stock bundle is set aside for replacement of broken panels, following the spare stock case discussed at 1:20:11.

## Acceptance coverage

| Area | Guided walkthrough | Additional automated checks |
|---|---|---|
| Order dates, allowed items, capacity and fulfillment | 1.1, 1.8–1.11 | Blackout overlap, one/two/max loads per mode, max + 1, project and product eligibility, and collection modes |
| Approval and BC Sales Order | 1.2–1.3, 1.12–1.16, 1.24 | Confirmed order enters Planning, closed order disappears from Monitor and source selection, and repeated close sync keeps one audit entry |
| Plan and review cutting and packing lists | 1.3–1.4, 1.17 | Draft versions, lane sequence, one Product ID per lane, lane reuse with a different product in another date or shift, matching list totals, and Free Use QR printing status |
| Stock, shortfall, cancellation and audit | 1.5–1.7, 1.18–1.23, 1.25–1.26 | Qty permission, reason, upper limit, reporting totals, second scans, stock-out of unstocked bundles, retry without duplicate stock, and history scoped to user permissions |

Run `scripts/journeys-check.mjs --chain` for 1.1–1.7, `scripts/journeys-check.mjs <scenario-id>` for individual browser flows, and `scripts/journey-1-acceptance-check.mjs` for the shared API and its saved records. The order and inventory checks cover additional form and planner variants.

BC reconciliation and production output use the local mock. Live integration and UAT stay with B13, B14 and B17. Business Central owns Delivery Orders and picking lists. NIIMBOT verification requires the physical printer. Inventory adjustments for repack, recut, and breakage sit in Journey 2.

## Tasks

- [x] 1-1 (2026-12-06) Write the steps of 1.1–1.7 from the menu docs and the built screens and add `data-tour` attributes.
- [x] 1-2 (2026-12-06) Prepare an order, plan or stocked bundle when opening a chapter independently.
- [x] 1-3 (2026-12-06) Carry the mock state through Next chapter, including 1.4 → Mobile, 1.5 → Web and 1.6 → Mobile.
- [x] 1-4 (2026-12-06) Use the shared stock movement API from Mobile and restore the shared bundle references used by
  Production Plan Report and Stock Management.
- [x] 1-5 (2026-12-06) Add 1.8–1.26 and verify the variants on the same screens and mock APIs used by Free Use.
- [x] 1-6 (2026-12-06) Verify order modes, shared inventory quantities, history, BC retry and closed SO audit against the resulting records.
- [x] 1-7 (2026-12-06) Review the cutting and packing lists with five sourced Product IDs and keep printing out of the walkthrough.
