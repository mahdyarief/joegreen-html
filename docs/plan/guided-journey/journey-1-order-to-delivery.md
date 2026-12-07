# Journey 1 · Order to delivery

Part of [Guided journeys](README.md). The scenario list reads the main flow from `js/tour/order-to-delivery.js` and the alternatives from `js/tour/order-to-delivery-scenarios.js`. Both use the staging references in `js/tour/order-to-delivery-setup.js`. The [requirements](../../../workflow/requirement.md) define the acceptance criteria.

| # | Chapter | Persona · signed in as | App | Ends when | Source |
|---|---|---|---|---|---|
| 1.1 | Customer creates an order | Customer Creator | Web | Day delivery for project H038/04 is submitted with its ship-to details, 500 and 3,300 mm panels, a BSO accessory, and the under-load confirmation | ORD-01–06, ORD-08 |
| 1.2 | Customer approver reviews the order | Customer Approver | Web | Approved order is sent to Sales/Admin | §3 step 1, Order History |
| 1.3 | Confirm the order and plan its released lines | Sales / Planner · Admin | Web | Confirm the submitted order, then allocate its 3,300 mm and 500 mm panels to A1 lane 00 on the Day shift, with one QR per length | PRD-01–08, SYNC-01 |
| 1.4 | Review the cutting and packing lists | Planner · Admin | Web | Check that the Cutting and Packing lists show six pieces in two lengths, and expand both bundle rows | PRD-03, PRD-08 |
| 1.5 | Scan a plan bundle into stock | Packer · Loading Team | Mobile | Find the web plan, scan one bundle, then close its completed receipt | INV-01, SYNC-01, SYNC-02 |
| 1.6 | Validate the lane and return unused pieces | Planner · Admin | Web | Review the stock-in count, invalidate the other QR and return its pieces to the SO | PRD-09, INV-03, SYNC-06 |
| 1.7 | Scan the plan bundle out for delivery | Picker · Loading Team | Mobile | The cancelled QR is declined and the stocked bundle has a completed Stock Out receipt | INV-05, SYNC-07, SYNC-08 |
| 1.8 | Validate and submit a weekly Bulk Order | Customer Creator | Web | Correct the date, PO, load cap, panel length and overload, then submit three separate orders | ORD-01–06, ORD-08 |
| 1.9 | Duplicate loads | Customer Creator | Web | The system multiplies the entered quantities across three loads and saves one order | ORD-03–05 |
| 1.10 | Individual loads | Customer Creator | Web | One order preserves the combined quantities entered for three loads | ORD-03–05 |
| 1.11 | Collect panels and accessories on different dates | Customer Creator | Web | See Panel selection lock when only the accessory date exists, enter the panel dates, then submit one order with both dates | ORD-07 |
| 1.12 | Request a correction | Customer Approver | Web | Revise records a reason and returns the order for correction | §3 |
| 1.13 | BC quantity shortage | Admin | Web | Review the shortage and leave the order pending confirmation | PRD-01 |
| 1.14 | BC line mapping required | Admin | Web | See the BSO line mapping issue before a confirmation can proceed | PRD-01 |
| 1.15 | BC availability check unavailable | Admin | Web | See the retryable availability error | PRD-01 |
| 1.16 | BC confirmation fails | Admin | Web | See the failed confirmation status without releasing the order | PRD-01 |
| 1.17 | Save and reopen a plan draft | Admin | Web | Reopen the draft from the list with the Day shift and released SO lines selected | PRD-06 |
| 1.18 | Stock in a short bundle | Loading Team | Mobile | Review three planned pieces, enter two packed pieces and give a reason | INV-02, SYNC-05 |
| 1.19 | Stock in a bundle with extra pieces | Loading Team | Mobile | Review three planned pieces, enter four packed pieces and give a reason | INV-02, SYNC-05 |
| 1.20 | Reject unknown and duplicate QR codes | Loading Team | Mobile | Reject unknown and duplicate scans, then stock in an eligible QR from the simulated plan | INV-01, SYNC-02 |
| 1.21 | Retry failed BC production output | Admin | Web | Post the existing output entry to its Production Order without a repeat stock movement | INV-01, SYNC-10 |
| 1.22 | Undo an incorrect scan | Admin | Web | Record a reason and post a compensating movement | INV-01, §7.1 |
| 1.23 | Trace a shortfall in Planning Monitor | Admin | Web | Expand the allocation and see the returned piece and quantity remaining to plan | INV-02, PRD-02 |
| 1.24 | Review a closed SO audit record | Admin | Web | Find the order under Closed and open its audit history | PRD-02 |
| 1.25 | Trace a scan in Scan History | Admin | Web | Find the bundle, actor, quantity and reference with date and user filters available | INV-01 |
| 1.26 | Correct packed pieces on the web | Admin | Web | Use the normal Stock In summary to record two of the three planned pieces and a reason | INV-02, SYNC-05 |

Use **Next chapter** through 1.1–1.7 to carry the order, plan and stock movements in the same browser tab while switching roles and apps. Start any alternative independently from the list. Setup stages its prerequisites through the mock APIs. The guide uses the Free Use controls, including the scanner, and both modes apply the same validation and data changes.

### Staging references

| Data | Reference used in the guide |
|---|---|
| Project and company | H038/04 and the customer on staging order `H038/04/2026/12/000001` |
| Shipping | Ship-to contact, company, address and postal code from the staged project and order |
| Truck and dates | Standard 30 t, with its saved tolerances; first eligible date from the Delivery Calendar |
| Customer PO | H038/04 as local walkthrough input. The staging order has no Customer PO. |
| Panel | `PX1500000600XXXXW60` with staging items `PC15000006000500W60` at 500 mm and `PS15000006003300W60` at 3,300 mm |
| Accessory | One `20000002` (JOE Green Panel Part - AC-CS0005-02), linked to the same staging BSO |
| Planning | A1 lane 00, 100 m, Day shift |

The guide orders two pieces at 500 mm and four at 3,300 mm. The same local order flows through customer
approval, mock BC confirmation, planning, cutting, packing, Stock In, lane validation, and Stock Out.
Stock In records the four-piece bundle. Lane validation returns the remaining two pieces to the SO and
invalidates their QR. Stock Out rejects that QR, then records the four-piece bundle.

Opening a chapter directly prepares its prerequisites through the mock APIs. Error and inventory variations
use local orders and plan bundles derived from the same staged master records. The historical plan
`PP-2612-00001` is a separate staging stock plan. Its four bundles remain available in Free Use.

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
- [x] ~~1-7 (2026-12-06) Review the cutting and packing lists with five sourced Product IDs and keep printing out of the walkthrough.~~ Superseded 2026-12-07 by the same Sales Order carried through chapters 1.1–1.7.
- [x] 1-8 (2026-12-07) Reconnect 1.1–1.7 to the same local order created from staging master data, and use
  exact product lengths, shipping defaults, the staging truck and A1 lane.
- [x] 1-9 (2026-12-07) Restore the 1.8–1.26 variants with staging references and simulated outcomes.
- [x] 1-10 (2026-12-07) Check that the order, two QR codes, stock movements and released pieces survive
  the web and scanner handoff.
