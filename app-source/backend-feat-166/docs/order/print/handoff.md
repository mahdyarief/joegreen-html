# Order Print Handoff

## Scope
- Task: `JOE-137`
- Feature: backend-generated customer purchase order PDF
- Endpoint: `GET /v1/orders/:id/print/pdf`

## Current Contract
- Response: `application/pdf`
- Default: inline preview
- Optional query:
  - `download=1` or `download=true`
  - `debugScenario=<scenario>`
- Permission: `order.order.print_detail`
- External account access: restricted to `activeProjectId`
- PL-173 order code format: `ProjectCode/yyyy/mm/000001`
- Download filename uses sanitized order code because `/` is not safe in `Content-Disposition` filenames.

## Main Files
Paths are relative to the backend repository root.

- [PrintOrderPdfUseCase.ts](../../../src/usecases/order/PrintOrderPdfUseCase.ts)
- [OrderPrintDtoHelper.ts](../../../src/usecases/order/helpers/OrderPrintDtoHelper.ts)
- [OrderPrintFilenameHelper.ts](../../../src/usecases/order/helpers/OrderPrintFilenameHelper.ts)
- [OrderPrintPdfHelper.ts](../../../src/usecases/order/helpers/OrderPrintPdfHelper.ts)
- [OrderPrintDebugScenarioHelper.ts](../../../src/usecases/order/helpers/OrderPrintDebugScenarioHelper.ts)
- [OrderController.ts](../../../src/controllers/api/OrderController.ts)
- [orderPrintDtoHelper.test.ts](../../../tests/unit/helpers/order/orderPrintDtoHelper.test.ts)
- [orderPrintFilenameHelper.test.ts](../../../tests/unit/helpers/order/orderPrintFilenameHelper.test.ts)

## Architecture
- `OrderController`: thin endpoint layer
- `PrintOrderPdfUseCase`: access control, DB reads, DTO assembly
- `OrderPrintDtoHelper`: display-ready mapping
- `OrderPrintPdfHelper`: PDF layout/rendering
- `OrderPrintDebugScenarioHelper`: dummy payloads for layout validation

## Final Layout Rules
- Header visual stays close to Figma:
  - logo left
  - `Customer Purchase Order`
  - truck image right
- Top content follows the latest Figma structure:
  - left column stack:
    - `Company Detail`
    - `Shipping Detail`
  - right column:
    - `Order Detail`
- Footer is simplified to:
  - `Created by`
  - `Approved by`
- Tables remain close to previous implementation because current table engine is already safer for long content and pagination.

## Data Rules
- `Created by` = `CreatedByAccount.fullName`
- `Approved by` = latest `order_sent` actor in the active cycle
- `Shipping Detail` source:
  - `Project Name` from project
  - other shipping fields from order
- `Registration Number` = `Project.Customer.businessRegistrationNumber`
- `Contact Person & Phone` = `Order.shippingName`
  - deprecated `Order.shippingPhone` is not printed
  - empty shipping name falls back to `-`
- `Order Date`:
  - source is `Order.createdAt`
  - converted to the Singapore business timezone
  - printed as `dd-MM-yyyy`, for example `24-04-2026`
- `Delivery Period`:
  - sources are `Order.deliveryStartDate` and `Order.deliveryEndDate`
  - different dates print as `24-04-2026 - 29-04-2026`
  - identical dates print once, for example `24-04-2026`
- `Panel List` and `Accessories List` columns:
  - `#`
  - `ITEM NAME`
  - `ITEM CODE`
  - `DESCRIPTION`
  - `QUANTITY`
  - `WEIGHT(KG)`
- Both item tables use the final column widths `20 / 172 / 110 / 120 / 62 / 56` pt with `3 pt` cell gaps.
- Panel and accessory `DESCRIPTION` values come from `OrderItem.snapDisplaySpecification` and fall back to `-`.
- `SELF_COLLECTION`:
  - `Truck Capacity = SELF COLLECTION`
  - `Number Of Truck` hidden
  - `Shipping Detail` still shows
  - shipping fields may fall back to `-`
- `Order ID`:
  - source is `Order.orderCode`
  - printed value can contain `/`, for example `ABCDEFGHIJKLMNO/2026/05/000001`
  - download filename sanitizes `/` to `_`, for example `ABCDEFGHIJKLMNO_2026_05_000001.pdf`

## Active-Cycle Approval Rule
- Active cycle starts from the latest `order_created` log
- Older approval history before that reset is ignored
- `Approved by` can still appear on:
  - `order_sent`
  - `order_rejected_by_admin`
  - `order_cancelled`
  - `on_delivery`
  - `delivered`
- If the order returns to `order_created`, approval cycle is reset

## Debug Scenarios
- `debugScenario=long-content`
- `debugScenario=many-panels`
- `debugScenario=many-accessories`
- `debugScenario=stress-all`
- `debugScenario=hardening-check`
- `debugScenario=self-collection`
- `debugScenario=cancelled`
- Debug scenarios use max-length PL-173 order code:
  - `ABCDEFGHIJKLMNO/2026/05/000001`
- `long-content` and `stress-all` include 5, 8, and 10 digit quantity samples:
  - `99999`
  - `99999999`
  - `4294967295`

## Practical Test URLs
- Normal:
  - `/v1/orders/:id/print/pdf`
- Download:
  - `/v1/orders/:id/print/pdf?download=true`
- Download with debug data:
  - `/v1/orders/:id/print/pdf?debugScenario=stress-all&download=true`
- Useful debug:
  - `/v1/orders/:id/print/pdf?debugScenario=long-content`
  - `/v1/orders/:id/print/pdf?debugScenario=self-collection`
  - `/v1/orders/:id/print/pdf?debugScenario=stress-all`
  - `/v1/orders/:id/print/pdf?debugScenario=hardening-check`

## Verification Status
- User-confirmed manual PDF checks passed on 2026-08-20 for:
  - normal flow
  - long content
  - many accessories
  - self collection
  - stress scenarios
- Confirmed visual coverage includes:
  - final title and date formats
  - panel and accessory descriptions
  - aligned full-width table grids
  - 5, 8, and 10 digit quantities
  - wrapping, pagination, total weight, and footer placement
- User-confirmed automated verification passed:
  - `yarn type-check`
  - `yarn vitest run tests/unit/helpers/order/orderPrintDtoHelper.test.ts`
  - `yarn build`
- No remaining visual limitation was reported by the user.

## Notes For Next AI / Dev
- Read these docs in order:
  1. [handoff.md](handoff.md)
  2. [content-source-map.md](content-source-map.md)
  3. [layout-source-of-truth.md](layout-source-of-truth.md)
- Do not reintroduce older print docs as source of truth.
