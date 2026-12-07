# Adjustment V2

## Overview
- Adjustment V2 is used for `CRUSHING`, `REPACKING`, and `RECUTTING`.
- UI and API use the term `Adjustment`.
- Existing backend tables still use repacking naming.
- Public endpoints use `/v1/adjustments`.

## Permissions
- `inventory.repacking.read`
- `inventory.repacking.create`

## Endpoints
- `GET /v1/adjustments`
- `GET /v1/adjustments/:id`
- `POST /v1/adjustments`

## Main Flow
- Open adjustment list.
- Scan source QR bundle.
- Group scanned bundles by source product and source length.
- Configure result length and bundle configs.
- Submit adjustment.
- Open adjustment detail.

## Current Truth
- Source bundle must be scanned; result item is not selected from dropdown.
- Source group is based on:
  - `ProductMasterId`
  - source item
  - source `lengthMm`
- Client sends result `lengthMm`, not result `ItemId`.
- Backend finds or creates item from `ProductMasterId + lengthMm`.
- Empty `results` means crushing-only.
- Same result length means `REPACKING`.
- Different result length means `RECUTTING`.
- Cutting allocation must fit actual source panels, not only total length.
- Detail response is group-aware and shaped for the new UI.

## Response Overview
- List response keeps the existing frontend list shape:
  - `id`
  - `code`
  - `createdAt`
  - `newItemCodes`
  - `newBatchCodes`
  - `sourceItemCodes`
- Detail response uses:
  - `groups[]`
  - `groups[].sourceBundles[]`
  - `groups[].resultConfigs[]`
  - `generatedBundles[]`

## Linked Docs
- [AI handoff](./ai-handoff.md)
- [FE wiring guide](./fe-wiring-guide.md)
- [Business rules](./business-rules.md)
- [Mobile API](./mobile-api.md)
