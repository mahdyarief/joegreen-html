---
title: "Use staging data as reference for sample data, not a 1:1 port"
author: Mahdy
date: 2026-12-07
branch: main
id: l-608f2512
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - docs/plan/guided-journey/auto-save.md
  - docs/plan/master-data/customer-management.md
  - docs/plan/master-data/product.md
  - docs/plan/master-data/project-management.md
  - docs/plan/requirement-changes.md
  - journal/2026-12-07.md
  - js/api/orders.js
  - js/api/production-plannings.js
  - js/api/released-sales-orders.js
---

## Decided
- Treat the staging dump (`app-source/data/`, `js/mock/staging-snapshot.js`) as a reference for real shapes, codes, names, dimensions, and relationships when generating sample data, rather than porting staging rows 1:1.
- Do not leave screens or guided journey scenarios empty/unavailable just because staging has 0 or 1 rows for that case (for example orders, yard capacities, self-collection flags, or product lifecycle). Build realistic sample fixtures from staging references while keeping real shapes and rules.

## In the code:
- `AGENTS.md` ("Mock data: real, never invented")
- `js/mock/staging-snapshot.js`, `js/mock/staging-order-volume.js`, `js/mock/yards.js`
