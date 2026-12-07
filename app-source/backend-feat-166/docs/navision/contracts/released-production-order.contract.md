# Released Production Order Contract

Last verified: 2026-09-22

## Status

- GET endpoint: confirmed
- Expand lines: confirmed
- Header/line technical keys: confirmed
- QR/stock mapping: implemented as optional BC path; legacy QR path remains supported
- Create Production Order readback: implemented; created header/line snapshots are stored locally

## Endpoint

```http
GET /api/appCentric/actJGP/v2.0/companies({companyId})/actJGPReleasedProdOrders?$expand=actJGPReleasedProdOrderLines
```

## Header Entity

- Entity type: `actJGPReleasedProdOrder`
- Technical key: `id`
- Business reference: `no`
- Navigation: `actJGPReleasedProdOrderLines`

| Field | Type | Nullable | Key | Notes |
|---|---|---:|---:|---|
| `id` | `Edm.Guid` | false | yes | Technical OData key. |
| `no` | `Edm.String` | true | no | Released Production Order No. |
| `description` | `Edm.String` | true | no | Header description. |
| `sourceType` | `Microsoft.NAV.prodOrderSourceType` | true | no | BC source type enum. |
| `sourceNo` | `Edm.String` | true | no | BC source no. |
| `quantity` | `Edm.Decimal` | true | no | Planned quantity. |
| `dueDate` | `Edm.Date` | true | no | Due date. |
| `startingDate` | `Edm.Date` | true | no | Start date. |
| `startingTime` | `Edm.String` | true | no | Start time. |
| `endingDate` | `Edm.Date` | true | no | End date. |
| `endingTime` | `Edm.String` | true | no | End time. |
| `locationCode` | `Edm.String` | true | no | Production location. |
| `thickness` | `Edm.Decimal` | true | no | Header spec. |
| `hollow_ProdOrder` | `Edm.Decimal` | true | no | Header spec. |
| `diameter_ProdOrder` | `Edm.Decimal` | true | no | Header spec. |

## Line Entity

- Entity type: `actJGPReleasedProdOrderLine`
- Technical key: `id`
- Business key candidate: parent production order + `lineNo`

| Field | Type | Nullable | Key | Notes |
|---|---|---:|---:|---|
| `id` | `Edm.Guid` | false | yes | Technical OData key. |
| `lineNo` | `Edm.Int32` | true | no | Required for production entry as `orderLineNo`. |
| `itemNo` | `Edm.String` | true | no | Required for production entry. |
| `description` | `Edm.String` | true | no | Item description. |
| `quantity` | `Edm.Decimal` | true | no | Planned line quantity. |
| `uom` | `Edm.String` | true | no | UOM. |
| `quanitty2nd` | `Edm.Decimal` | true | no | Metadata typo; use exact API field for reads. |
| `uom2nd` | `Edm.String` | true | no | Secondary UOM. |
| `width` | `Edm.Decimal` | true | no | Panel spec. |
| `length` | `Edm.Decimal` | true | no | Panel spec. |
| `wiredNonWired` | `Edm.String` | true | no | Wire mapping required. |
| `kgPerM2` | `Edm.Decimal` | true | no | Weight spec. |
| `panel` | `Edm.String` | true | no | Panel type. |
| `thickness` | `Edm.Decimal` | true | no | Panel spec. |
| `hollow` | `Edm.Decimal` | true | no | Need semantic confirmation. |
| `diameter` | `Edm.Decimal` | true | no | Panel spec. |
| `finishedQuantity` | `Edm.Decimal` | true | no | Finished quantity from BC. |
| `remainingQuantity` | `Edm.Decimal` | true | no | Remaining quantity from BC. |

## E-Ordering Runtime Mapping

| BC Field | E-Ordering Target | Status | Notes |
|---|---|---|---|
| Header `id` | `tb_bc_released_prod_orders.bcId` | implemented | BC technical reference. |
| Header `no` | `tb_bc_released_prod_orders.no`, QR Batch `bcProdOrderNo` | implemented | Local upsert key and Production Entry `orderNo`. |
| Line `id` | `tb_bc_released_prod_order_lines.bcId` | implemented | BC technical reference. |
| Header `no` + Line `lineNo` | local line business key | implemented | Unique local reference and Production Entry line identity. |
| Line `itemNo` | local line `itemNo`, QR Batch `bcItemNo` | implemented | Resolves local Item through `BC:ITEM:{itemNo}`. |
| Line `uom` / `uom2nd` | QR Batch UOM snapshots | implemented | Used by later Production Entry. |
| Line `finishedQuantity` | local line reference | implemented | Informational only. |
| Line `remainingQuantity` | local line reference/dropdown | implemented | Optional dropdown filter; not an output validation gate. |
| Header `locationCode` | local reference snapshot | implemented as reference | Create PO runtime location comes from backend env/config. |

Sync rules:

- Header upsert key is `no`.
- Line upsert key is `(prodOrderNo, lineNo)`.
- The latest successful pull marks missing header, line, and Resource rows inactive through `isActiveFromBc`.
- Line sync pre-resolves `ItemId`, `ProductMasterId`, `localMatchStatus`, and `localMatchReason`.
- Dropdowns expose only active, matched lines linked to a published PANEL Product Master.

## E-Ordering Rollout Behavior

- Released Production Order pull sync is a reference sync and can run while Production Output push is disabled.
- Create QR remains manually creatable through the legacy Product + Length path.
- The primary MVP Generate QR path creates a Production Order asynchronously when enabled, then reads this contract to store the resulting order/line snapshot.
- The old Create QR path can still select a matched Released Production Order Line; when selected, Actual Resource is required and stored as a QR Batch snapshot.
- The old Released Production Order section is currently hidden in FE but remains implemented.
- Stock In creates Production Entry outbox only for complete BC-mapped QR Batches when `BC_PRODUCTION_OUTPUT_PUSH_ENABLED=true`.
- Stock Out is not part of this contract and does not push Production Output to BC.

## Open Questions

- Should E-Ordering validate output against `remainingQuantity`?
- Is `quanitty2nd` a permanent API field name or a custom API typo to be fixed by Navision?
- Which Released Production Order status, if any, should become an E-Ordering eligibility filter?
