# BC Metadata Findings

Last updated: 2026-09-22

Sources:

- BC custom API metadata summary: `bc-metadata-summary.md`
- Structured metadata handoff: `bc-metadata-entities.json`
- SO staging runtime findings: `bc-so-staging-runtime-findings.md`
- UAT/Trail smoke tests in `../http`
- Confirmed CRT/BC discussion notes in `../confirm` when available

Latest full custom API metadata check:

- Checked live BC custom API `$metadata` again on 2026-09-16T09:07:11Z.
- Scope: all 18 custom API entity sets/entity types exposed by `api/appCentric/actJGP/v2.0`.
- Compared entity sets, entity types, keys, fields, nullable flags, max lengths, and enum types against `bc-metadata-entities.json`.
- Result: no entity set, key, field, nullable, max length, or enum drift was found.
- Lightweight availability check: all 12 business entity sets returned HTTP 200 with `$top=1` in both configured Sales and Production company routes.
- ODataV4 metadata still exposes `JGPIntegrationMgt_CreateSOFromStaging`, `JGPIntegrationMgt_PostProductionEntry`, `JGPIntegrationMgt_fnCreateReleasedProdOrderFromStaging`, and `JGPIntegrationMgt_fnGetBSOLineLineAvailability`.

Previous full check:

- Checked live BC custom API `$metadata` on 2026-08-24T05:07:11Z.
- Scope: all 17 custom API entity sets/entity types exposed by `api/appCentric/actJGP/v2.0`.
- Company route remains Sales/Master company: `BC_SALES_COMPANY_ID`.
- No entity set, key, or non-BSO endpoint field changes were found versus the previous docs snapshot.
- BSO line metadata did not change from the previous snapshot in this full check.
- BSO header metadata now includes `shipToAddress`, `shipToAddress2`, `shipToContact`, `shipToPostCode`, `projectcode`, and `bsoStatus`.

Latest focused Create Production Order metadata check:

- Checked live BC custom API `$metadata` on 2026-09-16T08:44:03Z.
- Scope: `actJGPProdOrderEntries` and `JGPIntegrationMgt_fnCreateReleasedProdOrderFromStaging`.
- Entity set count is now 18 because `actJGPProdOrderEntries` is exposed.
- Company route: Production company / Precast MY (`BC_PRODUCTION_COMPANY_ID`).
- `GET actJGPProdOrderEntries?$top=3` returned HTTP 200.
- `GET actJGPProdOrderEntries?$filter=created eq false&$top=5` returned HTTP 200 with no pending rows during the audit.

## Companies

| Purpose | Company | Company ID |
|---|---|---|
| Sales / Customer / Item / BSO / SO Staging | JOE Green Marketing Pte Ltd | `c09f54b5-e656-ef11-bfe2-6045bd200afc` |
| MY Sales / Customer / Item / BSO / SO Staging | JOE Green Marketing Sdn Bhd | `b9043fd7-e656-ef11-bfe2-6045bd200afc` |
| Production Order / Production Entry | JOE Green Precast Sdn Bhd | `865506fc-e656-ef11-bfe2-6045bd200afc` |

## Live Entity Counts Snapshot

Snapshot date: 2026-08-04.

These counts are useful for orientation only. They are not runtime truth because UAT data changes during smoke tests.

| Company | Entity | Count |
|---|---|---:|
| Marketing SG | `actJGPCustomers` | 525 |
| Marketing SG | `actJGPItems` | 47135 |
| Marketing SG | `actJGPItemUOMs` | 90343 |
| Marketing SG | `actJGPBSOs` | 914 |
| Marketing SG | `actJGPSOEntries` | 64 |
| Marketing SG | `actJGPReleasedProdOrders` | 0 |
| Marketing SG | `actJGPResources` | 0 |
| Marketing SG | `actJGPProductionEntries` | 0 |
| Precast MY | `actJGPCustomers` | 17 |
| Precast MY | `actJGPItems` | 48802 |
| Precast MY | `actJGPItemUOMs` | 94973 |
| Precast MY | `actJGPBSOs` | 4 |
| Precast MY | `actJGPSOEntries` | 30 |
| Precast MY | `actJGPReleasedProdOrders` | 371 |
| Precast MY | `actJGPResources` | 87 |
| Precast MY | `actJGPProductionEntries` | 12 |

## Endpoint Changes / Important Fields

### Sales Order Staging: `actJGPSOEntries`

Payload / request:

- `entryNo`: `Edm.Int32`, nullable in metadata but mandatory in live POST behavior.
- `blanketOrderNo`: `Edm.String`, max length 20.
- `blanketOrderLineNo`: `Edm.Int32`.
- `postingDate`, `orderDate`, `documentDate`, `dueDate`: `Edm.Date`, nullable.
- `externalDocumentNo`: `Edm.String`, max length 35.
- `customerPoNo`: `Edm.String`, max length 35, optional technically.
- `quantity`: `Edm.Decimal`.
- `uomCode`: `Edm.String`, max length 10.
- `quantity2nd`: `Edm.Decimal`.
- `uom2ndCode`: `Edm.String`, max length 10.

Response:

- `created`: `Edm.Boolean`.
- `createdDocumentNo`: `Edm.String`, max length 20.

Confirmed live behavior:

- `entryNo` must be unique and non-empty.
- `customerPoNo` can be omitted.
- If `customerPoNo` is sent, BC treats it as globally unique across customers.
- `JGPIntegrationMgt_CreateSOFromStaging` returns HTTP 200 with an `Edm.String` body. The string can be a Sales Order No or an error message.
- `dueDate` can be omitted. BC may read it back as blank/default date.
- `created=true` on staging is not enough to prove every expected SO line was created.
- After a process call returns an SO number, verify the actual SO with the standard Sales Order API and compare customer, line count, item, UOM, and quantity.
- BSO line availability should be checked before staging and can also be checked after processing to confirm quantity reduction.
- A previous `created=false` staging row can remain eligible and may be picked up by a later `CreateSOFromStaging` call.
- Creating a new retry attempt without reconciling old `entryNo` rows can carry old rows into the next process call.
- Do not rely on global pending staging rows in BC to determine E-Ordering queue health; use local outbox/attempt status.

Important SO smoke findings:

- Detailed runtime behavior is documented in `bc-so-staging-runtime-findings.md`.
- One valid SO can contain multiple BSO lines, but all rows must belong to the same E-Ordering SO context.
- If one row has duplicate `customerPoNo`, BC can skip that row and still create SO from other valid rows.
- If one row has invalid quantity, the whole attempt can fail and all related rows can remain `created=false`.
- An old quantity-invalid row that remains `created=false` can block a later process call even after a new valid row is inserted.
- If rows from different BSO/customer/order contexts are staged before one process call, BC can mark rows `created=true` while the actual SO only contains part of the expected lines. Avoid this completely.
- Failed rows do not always block a later SO, but old eligible rows can still be processed later if the context matches.

### BSO Header / Line

Header:

- Entity set: `actJGPBSOs`.
- Header key in metadata: `id`.
- BSO no field: `no`, max length 20.
- Customer fields: `sellToCustomerNo`, `billToCustomerNo`.
- Project business code field: `projectcode`, max length 20. This is the source for local `Project.code`.
- BSO order no remains `no`; store it separately as local `Project.bcBlanketOrderNo` and use it for SO staging `blanketOrderNo`.
- Project display/name field: `projectName`, max length 50.
- Ship-to fields now present in metadata: `shipToAddress` max length 100, `shipToAddress2` max length 50, `shipToContact` max length 100, `shipToPostCode` max length 20.
- MVP Project address mapping: `siteAddress = shipToAddress2` with fallback `'-'`; `postalCode = shipToPostCode`; `shipToContact = shipToContact`; `shipToAddress` is audit/reference only.
- `bsoStatus` is present as `Edm.String`. Raw BC values are cached for reference, then normalized into `Project.bsoStatus` (`IN_PROGRESS` / `COMPLETED`) to guard transaction availability.
- Expand line collection: `actJGPBSOLines`.

Line:

- Entity type: `actJGPBSOLine`.
- Line no: `lineNo`.
- Item no: `no`.
- Primary UOM field: `uom`, max length 10.
- Secondary UOM field: `uom2nd`, max length 10.
- `outstandingQuantity` exists but is not enough for SO availability validation.
- Dimension fields include `width`, `length`, `thickness`, `hollow`, `diameter`.

### BSO Line Availability Function

Action:

`JGPIntegrationMgt_fnGetBSOLineLineAvailability`

Request:

```json
{
  "blanketOrderNo": "BSO-JGMPL24-00043",
  "blanketOrderLineNo": 32187
}
```

Response:

```json
{
  "value": 1662.225
}
```

Notes:

- Return type is `Edm.Decimal`.
- Availability follows the BSO line primary UOM, for example `M2`.
- For panel smoke, `quantity2nd = 1` with `uom2ndCode = PC` worked when `quantity` was sent in `M2`.

### Production Entry: `actJGPProductionEntries`

Payload / request:

- `entryNo`: `Edm.Int32`, nullable in metadata but required at runtime. E-Ordering allocates and sends a positive unique value; the create response may echo the same value.
- `orderNo`: `Edm.String`, max length 20.
- `orderLineNo`: `Edm.Int32`.
- `documentNo`: `Edm.String`, max length 20.
- `itemNo`: `Edm.String`, max length 20.
- `operationNo`: `Edm.String`, max length 10.
- `outputQuantity`: `Edm.Decimal`.
- `unitOfMeasureCode`: `Edm.String`, max length 10.
- `outputQuantity2nd`: `Edm.Decimal`.
- `uom2nd`: `Edm.String`, max length 10.
- `actualResourceCode`: `Edm.String`, max length 20.

Response:

- `Posted`: `Edm.Boolean`.

Action:

- `JGPIntegrationMgt_PostProductionEntry(entryNo: Edm.Int32)`.
- Return type: `Edm.String`.

### Create Production Order: `actJGPProdOrderEntries`

Purpose:

- Create Production Order staging row from E-Ordering Generate QR.
- This is not the Stock In / Production Entry endpoint.
- Stock In / Production Output still uses `actJGPProductionEntries`.

Payload / request:

- `entryNo`: `Edm.Int32`, nullable in metadata. BC generated in existing sample rows.
- `sourceType`: `Microsoft.NAV.prodOrderSourceType`; PM confirmed E-Ordering uses `Item`.
- `sourceNo`: `Edm.String`, max length 20. PM confirmed it uses selected panel's BC Item No.
- `quantity`: `Edm.Decimal`. UAT smoke confirmed BC treats this as base UOM quantity for the tested panel item.
- `unitOfMeasureCode`: `Edm.String`, max length 10. UAT smoke confirmed `M2` works for the tested panel item.
- `dueDate`: `Edm.Date`. PM confirmed Generate QR form input; current FE default is H-1.
- `locationCode`: `Edm.String`, max length 10. PM initially confirmed fixed `MAIN`, but UAT smoke needs follow-up because `WHFG + M2-20` posted successfully while `MAIN + A1-00` failed during Production Entry post.

Response / readback:

- `created`: `Edm.Boolean`.
- `createdDocumentNo`: `Edm.String`, max length 20.
- `errorMessage`: `Edm.String`, max length 250.

Enum:

- `prodOrderSourceType` exposes `Item`, `Family`, and `Sales_x0020_Header`.
- E-Ordering uses only `Item` for MVP.

Action:

- `JGPIntegrationMgt_fnCreateReleasedProdOrderFromStaging`.
- Metadata exposes no request parameters.
- Return type: `Edm.String`.

Live read sample from Precast MY on 2026-09-16:

- Existing rows had `sourceType=Item`, `sourceNo=PC10064076002250N00`, `quantity=1`, `locationCode=MAIN`, `created=true`, and `createdDocumentNo` values such as `PROD26-06379`.

UAT write smoke update from 2026-09-18:

- For sample panel `PC10064076002250N00`, `1 PC = 1.35 M2`.
- Payload `quantity=1.35`, `unitOfMeasureCode=M2`, `locationCode=WHFG` created Released PO `PROD26-06413`.
- Production Entry using `actualResourceCode=M2-20` posted successfully and updated Released PO line to `finishedQuantity=1.35`, `remainingQuantity=0`.
- Previous combination `locationCode=MAIN` + `actualResourceCode=A1-00` failed during Production Entry post with `Item Journal Line does not exist`.
- Payload `quantity=1`, `unitOfMeasureCode=PC`, `locationCode=MAIN` created `PROD26-06418`, but Released PO line readback was `quantity=1`, `uom=PC`, `quanitty2nd=0.74074`, not `1 PC`.

Confirmed behavior from BC email response:

- `JGPIntegrationMgt_fnCreateReleasedProdOrderFromStaging` processes all pending staging rows.
- Concurrent trigger calls are allowed.
- One trigger can process rows created by other concurrent E-Ordering requests; this is expected by BC.
- Each staging row should still be read back by its own `entryNo`.
- `entryNo` is the primary key for `actJGPProdOrderEntries`.
- Failed rows stay failed and are not picked up again unless `errorMessage` is cleared.
- BC recommends retry by creating a new staging row.
- If POST fails or times out, E-Ordering should GET `actJGPProdOrderEntries` before retrying to avoid duplicates.

### Released Production Order

Entity set:

- `actJGPReleasedProdOrders`.
- Current live count in Precast MY: 371.
- Current live count in Marketing SG: 0.

Important fields:

- Header key in metadata: `id`.
- Header no field: `no`, max length 20.
- Header fields include `description`, `description2`, `sourceType`, `sourceNo`, `quantity`, `dueDate`, `startingDate`, `endingDate`, `locationCode`, and `resourceCode`.
- Header `resourceCode` is available.
- Expand line collection: `actJGPReleasedProdOrderLines`.
- Line no: `lineNo`.
- Line item field: `itemNo`, max length 20.
- Line quantity fields include `quantity`, `finishedQuantity`, and `remainingQuantity`.
- Line field `quanitty2nd` is still spelled as `quanitty2nd` in metadata.
- Line UOM fields are `uom` and `uom2nd`.
- Line dimension fields include `width`, `length`, `thickness`, `hollow`, and `diameter`.

Live sample from Precast MY on 2026-08-04:

- `PROD25-11644`, resource `M2-20`, 1 line.
- `PROD26-01940`, resource `M1-09`, 2 lines.
- `PROD26-01954`, resource `M3-04`, 3 lines.

## Implementation Notes

- SO staging must be processed one E-Ordering SO at a time.
- Do not insert staging rows for different customers/orders before one `CreateSOFromStaging` call.
- Validate SO availability with `JGPIntegrationMgt_fnGetBSOLineLineAvailability`, not only `outstandingQuantity`.
- Treat `customerPoNumber` as optional in E-Ordering, but unique global when provided.
- For SO staging, E-Ordering must generate and store a locally managed unique Int32 `entryNo` for every staging row attempt.
- For Production Entry, allocate `entryNo` in E-Ordering before POST, verify the response value when present, and reuse the same value for `JGPIntegrationMgt_PostProductionEntry`.
- For Create Production Order, the trigger is not scoped to the just-created row; it processes all pending rows.
- For Create Production Order success/failure, read back the staging row by `entryNo` and evaluate `created`, `createdDocumentNo`, and `errorMessage`.
- For Create Production Order quantity, convert E-Ordering PCS to BC base UOM before sending. For the tested panel item, `bcQuantity = qtyPc * 1.35`.
- Continue using base UOM payload until BC clarifies why `quantity=1`, `unitOfMeasureCode=PC` produced `quanitty2nd=0.74074` in `PROD26-06418`.
- Do not hardcode `MAIN` or accept any active Resource as valid until BC/JoeGreen confirms valid `locationCode + actualResourceCode` mapping.
- On SO timeout or unknown response, reconcile by the SO attempt's `entryNo` values before retrying or moving to the next attempt.
- If all expected staging rows have `created=true` and the same `createdDocumentNo`, still verify the actual SO lines before marking success.
- If only some rows are `created=true`, or if actual SO line readback does not match expected items/qty, mark the sync as `NEED_REVIEW` and do not auto retry.
- For business errors such as quantity availability or duplicate `customerPoNo`, do not blindly create a new attempt. Fix data or confirm the old attempt is safe before retry.
- If any expected row remains `created=false`, do not continue SO queue automatically until the unresolved row is reviewed or cleared.
