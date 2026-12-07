# BC/Navision Mapping Analysis

This folder maps BC/Navision API objects to E-Ordering tables, flows, and business decisions.

Mapping docs are not the API contract source of truth. Use:

- `../contracts/` for endpoint, field name, key, type, and response behavior.
- `../mapping/` for E-Ordering storage and domain decisions.

## Read by Track

| Track | Mapping Docs |
|---|---|
| Master data | Customer uses `../features/customer-bc-sync.md`; Item/Product Master uses `../features/item-product-master-bc-sync.md`; Location uses `location-mapping-analysis.md` |
| BSO as Project | `../features/bso-as-project.md` |
| Sales Order write | `../features/so-staging.md` |
| Production Output | `production-output-data-mapping.md` |
| Yard / standalone Resource Sync | [Yard guide](../../production-planning/yard-configuration.md) for local candidate/configuration ownership and Resource publication |

## Current Decision State

Implemented and documented:

- BC keys and main field names.
- BSO line shape and SO staging dependency.
- Resources are mirrored locally by standalone BC_RESOURCE_PULL_SYNC. Full Released Production Order pull is retired; retained PO references/shared helpers still support legacy reads and targeted Create PO readback. See the Yard guide for the cutover boundary.
- Required write fields for SO staging and Production Entry.
- Generate QR stores the Actual Resource snapshot and optionally creates a BC Production Order through outbox/worker.
- Stock In reuses QR Batch BC mapping and optionally creates a Production Entry outbox.
- Production Output field ownership and conversion rules are documented in `production-output-data-mapping.md`.

Still needs BC/business confirmation:

- BSO is Project; current behavior is documented in `../features/bso-as-project.md`.
- Customer storage and sync/import behavior are documented in `../features/customer-bc-sync.md`.
- Item/Product Master storage and sync/import behavior are documented in `../features/item-product-master-bc-sync.md`.
- Valid `locationCode + actualResourceCode` combinations.
- Final PC UOM behavior; the current implementation converts PCS to BC base UOM.
- Production Entry posted-state readback and safe retry after an ambiguous write.
- Location remains environment-configured; a local Location master is deferred.
- SO outbox/log MVP behavior is documented in `../features/so-staging.md`.
- BC idempotency guarantees for Production Entry.

## Label Rules

- `confirmed`: verified by metadata, smoke response, PDF, or PM confirmation.
- `assumption`: reasonable implementation assumption.
- `need confirm`: must be clarified before production behavior depends on it.
