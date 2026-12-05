# Journey 1 · Order to delivery

Part of [Guided journeys](README.md). Chapter data goes in `js/tour/journeys.js` ([engine.md](engine.md#data-shape)).

| # | Chapter | Persona · signed in as | App | Ends when | Source |
|---|---|---|---|---|---|
| 1.1 | Customer creates an order | Customer · Customer Creator | Web | Order submitted | §3 step 1, ORD-01–05 |
| 1.2 | The order is approved | Customer Approver, then Sales/Admin · Admin | Web | Order approved / reviewed | §3 step 1, `docs/plan/orders/order-list-and-tracking.md` |
| 1.3 | Plan the open order lines | Planner · Admin | Web | Plan processed | §3 step 2, J1, PRD-01–07 |
| 1.4 | Print the cutting list and QR labels | Planner · Admin | Web | Print opened | §3 step 3, J2, PRD-08 |
| 1.5 | Scan bundles into stock | Packer · Warehouse | Mobile | Stock In receipt | §3 step 5, J3, INV-01, SYNC-02 |
| 1.6 | Check planned vs stocked | Planner · Admin | Web | Lane validated | §3.1 step 7, J5, J8, PRD-09 |
| 1.7 | Scan bundles out for delivery | Picker · Warehouse | Mobile | Stock Out receipt | §3 step 7, J7, INV-05 |

- Source: §3 steps 1–7, J1–J8.
- 1.2 depends on which approvals the order mock supports (customer approve, then admin review); confirm when writing
  its steps.
- 1.7 needs `IN_STOCK` bundles: chapter `setup` stocks some in when the seed has none.

## Tasks

- [ ] 1-1 Write the steps of 1.1–1.7 from the menu docs and the built screens; add `data-tour` attributes.
- [ ] 1-2 Chapter `setup` where the seed is not in the needed state (1.7).
- [ ] 1-3 `next` links: 1.4 → 1.5 opens mobile, 1.5 → 1.6 opens web, 1.6 → 1.7 opens mobile.
