# Production Planning — PM review

Last updated: 2026-12-18

This file separates prototype updates for information from decisions requiring PM confirmation.
EO means the existing E-Ordering application; HTMLPM means this HTML prototype.
There are **four topics and five questions** because PM-03 has two independent decisions.
Please record answers under the stable question IDs below. All PM answers are currently **Pending**.
This document does not amend the approved requirement baseline by itself.

## Review baseline and response instructions

The prototype updates were already pushed directly to `main` in
[a0991e3](https://github.com/mahdyarief/joegreen-html/commit/a0991e3).
This follow-up review collects decisions about that baseline; it does not reintroduce the prototype changes.

Please open the full file using **View file** if the PR diff only shows this follow-up section.
Reply in the PR conversation using these IDs, or update the corresponding **PM answer** fields:

| Question | Requested response |
| --- | --- |
| PM-01 | Approve Product instead of Size, or specify the alternative |
| PM-02 | Confirm the allocation example/wording, or describe the intended rule |
| PM-03A | A: exclusive lane, or B: shared remaining capacity |
| PM-03B | A: both statuses, B: configuration only, or C: usage only |
| PM-04 | A: Processed only, or B: include allocated Draft proposals |

A merge alone does not record a PM decision. Answers remain Pending until explicitly provided and reconciled
with the affected requirements and EO coordination notes.

## Information — prototype changes

### Updates available in HTMLPM

These updates are included in the baseline commit above. Their deployment has not been verified.

Open **Production Planning → PP-20261227-013 → Lanes → M2-02**.
The production slot is **28 December 2026 / M2 / Day**.

| Update | What the prototype shows | Boundary |
| --- | --- | --- |
| Extra sample | The same product, `PX2006414600XXXXW30`, has 12 Regular PCS at 3,750 mm and 3 Extra PCS at 500 mm on M2-02. The Extra line belongs to a separate, shared Extra PO. | Reclassifies the existing short stock bundle; quantities, volume and lane allocation are unchanged. At most one Extra PO exists per planning, with each line retaining its physical lane. |
| BC error and retry preview | Regular retains its saved status; the sample Extra PO starts as Failed. **View error** opens a safe synthetic error message and **Retry (demo)**. Retry simulates Processing → Success for that PO. | The table has no separate Retry button. No request is sent to BC and no saved PO status is changed. Reopening Lanes resets the preview. Actual EO retry still requires backend integration and permission work. |
| Print/Download visibility | The permission generator now uses the current BE checkout and includes Planning Print/Download permissions. A refreshed Admin session can show the existing actions. | Actions remain per lane and permission-gated. Prototype output is printable HTML / an HTML download, not a real PDF implementation. |

See the [Production Planning guide](../plan/inventory-planning/production-planning.md)
for sample navigation, the demo flow and permission refresh instructions.

### EO delivery direction — not yet implemented

- Scope is Production Planning and Production Plan Report. Production List / Cutting List, including A3 output,
  is deferred to a separate task; Planning input/persistence for Customisation, Cement Type and Packing Option remains in scope.
- The EO Report will use a table with backend pagination, item/length/PCS summaries, planned volume per lane,
  and a separate yard-summary read. Report Visualization will be removed; the Auto Lane wizard visualization remains.
- Existing EO Stock In/Validation rules, bundle status labels and per-lane QR/PDF behavior are retained.
  Lane-modal details retain existing per-planning expansion and backend pagination, with added Customer PO and Customer/Project.
- These are Owner-approved directions, not a claim that EO code has changed. The five PM decisions below remain open.

### Verification limits

- **Owner-reported:** Extra/Regular sample breakdown and retry preview became visible; permission generation
  completed with 95 entries and Print/Download became visible after session refresh.
- **Historical Owner-reported PASS:** module check before subsequent preview edits; it does not verify later changes.
- **Known test gaps:** the restored staging-data test still expects Without SO for the intentionally reclassified
  sample. A legacy-save check also exceeded its simulated quota: 1,179,480 characters versus 1,000,000.
  Automated testing was stopped at the Owner's request; the suite is not claimed PASS.
- **Not verified:** final error-modal retry interaction, print/download artifacts, actual BC retry and EO implementation.

## Confirmation required

### PM-01 — Replace Size with Product in lane views

**Difference:** EO currently groups compatible panels by thickness and diameter. HTMLPM's product-selection flow
uses Product Master identity, but some lane views still show only Size. Different products can have identical dimensions.
The Owner has approved ProductMasterId grouping/validation; this question concerns its presentation.

**Question:** May we replace Size/Group with **Product**, showing product name and readable Product Master code,
without repeating thickness × diameter or keeping a separate Size column?

| Before | Proposed |
| --- | --- |
| Size: `200 × 64 mm` | Product: **Joe Green Wall Panel - Custom Hollow (W)**, `PX2006414600XXXXW30` |

Apply to:

- Create/Edit → Auto Lane → Lane Visualization → **Lane Configuration** table.
- The same section's **Lane Usage** cards.
- **Production Plan Report** table and its **lane detail modal**.

Keep Select Lanes product-based and preserve item codes, panel lengths and PCS in item details.
This does not remove technical Product Dimension fields everywhere. The code shown is the readable product code, not a UUID.

**Recommendation:** approve the proposed Product presentation.

**PM answer:** Pending — approve, or specify the preferred alternative.

### PM-02 — Clarify when allocation moves to the next selected lane

**Difference:** PRD-04 says to move on when a lane is full. HTMLPM checks selected lanes from the beginning for
each bundle and can use a later lane when the current bundle does not fit, then fill an earlier lane with a shorter bundle.
The Owner approved this allocation behavior; the requirement wording needs confirmation.

Example: the planner selects L07 (30 m capacity), then L04 (24 m), for the same product.

| Bundle | Required length | Placement |
| --- | ---: | --- |
| 6 PCS × 3 m | 18 m | L07; 12 m remains |
| 6 PCS × 2.5 m | 15 m | L04; the whole bundle cannot fit the 12 m left on L07 |
| 6 PCS × 2 m | 12 m | L07; the earlier remaining space is reused |

**Question:** Can the wording be clarified to mean: process longest panel lengths first, check lanes in the
planner's selected order for each whole bundle, and use the first compatible lane with enough space?

**Recommendation:** confirm this behavior and update the wording; do not require a lane to reach zero remaining space before trying another lane.

**PM answer:** Pending — confirm the example and wording, or describe the intended alternative.

### PM-03A — Can another planning use remaining lane capacity?

**Difference:** EO permits compatible Processed allocations to share a lane's remaining capacity.
HTMLPM PRD-05 blocks another planning once a lane has a Processed plan for the same date and shift.
The reviewed client material does not fully establish that cross-planning restriction.

Example: Planning A is Processed and uses 18 m of a 30 m lane. Planning B uses the same Product Master,
production date and shift and needs the remaining 12 m.

**Question:** Which rule should EO apply?

- **A — Exclusive, as in HTMLPM:** Planning B cannot use the lane, even though 12 m remains.
- **B — Shared capacity, as in EO:** Planning B may use it if compatibility and capacity checks pass.

Drafts do not reserve lanes under either option. One planning may use multiple lanes.

**PM answer:** Pending — choose A or B, or state another rule.

### PM-03B — Which lane status should the Report display?

**Difference:** these labels explain different facts:

| EO lane configuration/master status | HTMLPM usage/availability status |
| --- | --- |
| Configured, New, Needs configuration, Missing from BC | Available, Used this shift, Unavailable; Missing from BC where applicable |
| Describes configuration and BC membership | Describes availability/use for the selected date and shift |

Configured does not mean empty. Used this shift indicates a Processed allocation, not completed physical production.
Here, Missing from BC refers to the lane/resource master. This question is separate from a Production Order's
BC creation status or the View error/Retry flow described above.

**Question:** Which presentation should the EO Report use?

- **A — Both:** configuration and usage status, for example Configured · Used this shift.
- **B — Configuration only:** retain the existing EO presentation.
- **C — Usage only:** follow HTMLPM's presentation.

**Recommendation:** A, because the two statuses convey different information.
Choose the booking rule in PM-03A independently; the display choice must not silently change eligibility.

**PM answer:** Pending — choose A, B or C, or describe another presentation.

### PM-04 — Should the Report include Draft proposals?

**Difference:** EO Lane Usage reports Processed bookings only. HTMLPM PRD-09 also shows saved Draft lane
allocations as separate proposals, with independent usage/balance and a shortcut to edit that lane in Auto Lane.
HTMLPM records this as a user decision dated 11 December 2026; an explicit client request was not found in the reviewed material.

For a 50 m lane, Draft A using 30 m is a 60% proposal and Draft B using 40 m is an 80% proposal.
They are alternatives, not 140% official booking. Drafts without lane allocations do not appear in lane proposals.

**Question:** Does EO need this comparison in the Report?

- **A — Processed only:** keep Report focused on committed plans; review Drafts through Planning list/edit and Auto Lane.
- **B — Include allocated Drafts:** show each as a separate proposal, never added to official booking or stock.

**Recommendation:** A unless planners need to compare multiple Drafts in one Report. This avoids adding proposal
rows, totals and editing shortcuts when existing Draft review already meets their needs. Draft-in-Report is not yet approved delivery scope.

**PM answer:** Pending — choose A or B, or describe the required planning workflow.

References: [requirement baseline](../../workflow/requirement.md) (PRD-03, PRD-04, PRD-05 and PRD-09),
[requirement history](../plan/requirement-changes.md), and [meeting summary](../../workflow/meeting-summary-2026-12-05.md).
After answers are recorded, reconcile the affected existing requirements and feature guides; retain the decision provenance here.
