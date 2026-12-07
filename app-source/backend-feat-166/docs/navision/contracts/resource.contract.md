# Resource Contract

BC metadata baseline verified: 2026-09-22

## Status

- GET endpoint: confirmed
- Key: confirmed from metadata
- Required for production entry POST: confirmed from PDF
- E-Ordering selection/storage behavior: implemented

## Endpoint

```http
GET /api/appCentric/actJGP/v2.0/companies({companyId})/actJGPResources
```

## Entity

- Entity type: `actJGPResource`
- Key: `no`

## Important Fields

| Field | Type | Nullable | Key | Notes |
|---|---|---:|---:|---|
| `no` | `Edm.String` | false | yes | Resource no. Required as `actualResourceCode` for production entry. |
| `name` | `Edm.String` | true | no | Resource name. |
| `name2` | `Edm.String` | true | no | Additional name. |

## E-Ordering Runtime Mapping

[Yard/Resource Sync](../../production-planning/yard-configuration.md) owns local grouping, business configuration, publication and deployment cutover. The BC entity/fields above remain the external contract.

| BC Field | E-Ordering Target | Status | Notes |
|---|---|---|---|
| `no` | `tb_bc_resources.no`, QR Batch `bcActualResourceCode` | implemented | User-selected during Generate QR and reused by Stock In. |
| `name` | `tb_bc_resources.name`, QR Batch `bcActualResourceName` | implemented | Display/reference snapshot. |
| `name2` | `tb_bc_resources.name2` | implemented | Fallback display/reference value. |

Runtime rules:

- Resource rows are pulled by standalone `BC_RESOURCE_PULL_SYNC` from the BC Production company. Full `BC_PROD_ORDER_PULL_SYNC` execution is retired; shared helpers/history remain.
- Sync upserts by `no` and marks rows missing from the latest successful snapshot inactive.
- Resource dropdown reads local DB only and exposes `isActiveFromBc=true` rows.
- User must explicitly select `BC Actual Resource Code` during Generate QR; there is no default.
- Backend validates the selected code against the local BC Resource reference and stores code/name snapshots on QR Batch.
- Stock In does not accept Actual Resource input; it uses the QR Batch snapshot.
- Create Production Order API does not expose an Actual Resource field, so the value is not sent until Production Entry.

## Open Questions

- What is the valid `locationCode + actualResourceCode` mapping for production use?
- Should the Resource dropdown be filtered by location, item, routing, lane, or area?
