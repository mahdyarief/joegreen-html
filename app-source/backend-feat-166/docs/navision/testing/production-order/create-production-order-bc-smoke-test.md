# Create Production Order Direct BC Smoke Test

Last executed: 2026-09-18

## Purpose

Record direct Business Central UAT evidence for Create Production Order and Production Entry independently from E-Ordering backend, worker, and FE behavior.

Use `../../http/bc-create-production-order.http` to repeat this smoke test. Use only approved dummy UAT data and do not retry an ambiguous write blindly.

## Scope

- Environment: BC Trail/UAT.
- Company role: Production.
- Test item: `PC10064076002250N00`.
- Confirmed conversion for the test item: `1 PC = 1.35 M2`.

Endpoints exercised:

```text
POST actJGPProdOrderEntries
POST JGPIntegrationMgt_fnCreateReleasedProdOrderFromStaging
GET  actJGPProdOrderEntries by entryNo
GET  actJGPReleasedProdOrders with expanded lines
POST actJGPProductionEntries
POST JGPIntegrationMgt_PostProductionEntry
GET  actJGPProductionEntries by entryNo
```

## Confirmed Happy Path

Create Production Order payload:

```json
{
  "sourceType": "Item",
  "sourceNo": "PC10064076002250N00",
  "quantity": 1.35,
  "unitOfMeasureCode": "M2",
  "dueDate": "2026-09-18",
  "locationCode": "WHFG"
}
```

Observed result:

```text
Create PO staging entryNo=990000016
created=true
createdDocumentNo=PROD26-06421
errorMessage=""
Released PO line=10000
quantity=1.35 M2
quantity2nd=1 PC
```

Production Entry payload:

```json
{
  "entryNo": 19,
  "postingDate": "2026-09-18",
  "orderNo": "PROD26-06421",
  "documentNo": "PE-TEST-019",
  "itemNo": "PC10064076002250N00",
  "orderLineNo": 10000,
  "outputQuantity": 1.35,
  "unitOfMeasureCode": "M2",
  "outputQuantity2nd": 1,
  "uom2nd": "PC",
  "actualResourceCode": "M2-20"
}
```

Observed result:

```text
Process response=Posted Successfully
Production Entry posted=true
Released PO finishedQuantity=1.35
Released PO remainingQuantity=0
```

Confirmed rules:

- `createdDocumentNo` is the created Released Production Order number.
- Create Production Order `quantity` is interpreted in the submitted base UOM.
- Production Entry requires a non-zero unique `entryNo` at runtime.
- The same Production Entry `entryNo` is sent to staging create and the process function.
- `WHFG + M2-20` is a confirmed working combination for this item.

## Create Production Order Readback And Concurrency

BC confirmed that the Create Production Order trigger has no row parameter and processes pending staging rows for the company.

Two pending staging rows were processed successfully:

```text
entryNo=990000011 -> createdDocumentNo=PROD26-06416
entryNo=990000012 -> createdDocumentNo=PROD26-06417
```

Rules:

- Trigger summary text is informational only.
- Determine each request result by reading its own staging row by `entryNo`.
- Success requires `created=true`, non-empty `createdDocumentNo`, and empty `errorMessage`.
- If create POST times out, reconcile the staging row before creating another one.

## PC UOM Finding

The following Create Production Order payload did not represent one PC as expected:

```json
{
  "sourceType": "Item",
  "sourceNo": "PC10064076002250N00",
  "quantity": 1,
  "unitOfMeasureCode": "PC",
  "dueDate": "2026-09-15",
  "locationCode": "MAIN"
}
```

Observed Released PO:

```text
createdDocumentNo=PROD26-06418
quantity=1
uom=PC
quanitty2nd=0.74074
uom2nd=PC
```

MVP decision: convert PCS to base UOM using BC Item UOM setup and submit the base UOM until BC clarifies this behavior.

## Confirmed Failure Evidence

Combination:

```text
locationCode=MAIN
actualResourceCode=A1-00
```

Production Entry staging create succeeded, but processing failed with:

```text
Item Journal Line does not exist. Journal Template Name='', Journal Batch Name='', Line No.='0'
```

Conclusion: an active Resource is not automatically valid for every location, item, or production setup.

## Pending Confirmation

- Final production location.
- Valid location/resource/item/routing matrix.
- Whether Resource options can be filtered from a BC-provided rule or endpoint.
- Final `PC` UOM behavior.
- Whether routing/operation fields become mandatory for other setups.
- Safe Production Entry reconciliation/cleanup after an ambiguous create or process result.

