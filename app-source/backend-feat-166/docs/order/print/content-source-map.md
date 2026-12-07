# Order Print Content Source Map

## Purpose
Map every visible PDF field to its backend source so maintenance stays fast and safe.

| Section | Field | Source | Logic / Notes |
|---|---|---|---|
| Header | Customer Purchase Order | Static | Hardcoded title |
| Company Detail | Company Name | `Project.Customer.company` | Customer company |
| Company Detail | Registration Number | `Project.Customer.businessRegistrationNumber` | Falls back to `-`; does not use the BC Customer No. |
| Company Detail | Company Address | `Project.Customer.fullAddress` | Customer full address |
| Company Detail | Company Phone | `Project.Customer.phone` | Customer phone |
| Shipping Detail | Project Name | `Project.name` | Project name |
| Shipping Detail | Shipping Address | `Order.shippingAddress` | Falls back to `-` if empty |
| Shipping Detail | Postal Code | `Order.postalCode` | Falls back to `-` if empty |
| Shipping Detail | Contact Person & Phone | `Order.shippingName` | Falls back to `-`; deprecated `shippingPhone` is not printed |
| Order Detail | Order Date | `Order.createdAt` | Singapore business timezone; `dd-MM-yyyy` |
| Order Detail | Customer PO | `Order.customerPoNumber` | Customer PO |
| Order Detail | Order ID | `Order.orderCode` | Printed as order ID. PL-173 format is `ProjectCode/yyyy/mm/000001`; value may contain `/`. |
| Order Detail | Truck Capacity | `Order.truckSize` + `Order.truckMaxLoadTon` | `SELF COLLECTION` special case |
| Order Detail | Number Of Truck | `Order.truckCount` | Hidden for `SELF_COLLECTION` |
| Order Detail | Delivery Period | `Order.deliveryStartDate` + `Order.deliveryEndDate` | `dd-MM-yyyy - dd-MM-yyyy`; identical dates print once |
| Order Detail | Order Status | `Order.status` | Mapped by status label helper |
| Panel List | Item Name | `OrderItem.snapProductName` | Snapshot field |
| Panel List | Item Code | `OrderItem.itemCode` fallback `OrderItem.snapProductCode` | Snapshot/display field |
| Panel List | Description | `OrderItem.snapDisplaySpecification` | Snapshot field; falls back to `-` |
| Panel List | Quantity | `OrderItem.quantity` | Raw quantity |
| Panel List | Weight (KG) | `OrderItem.totalWeightKg` | Formatted |
| Accessories List | Item Name | `OrderItem.snapProductName` | Snapshot field |
| Accessories List | Item Code | `OrderItem.itemCode` fallback `OrderItem.snapProductCode` | Snapshot/display field |
| Accessories List | Description | `OrderItem.snapDisplaySpecification` | Snapshot field; falls back to `-` |
| Accessories List | Quantity | `OrderItem.quantity` | Raw quantity |
| Accessories List | Weight (KG) | `OrderItem.totalWeightKg` | Formatted |
| Total Weight | Total Weight | `Order.totalWeightKg` | Formatted + `KG` suffix |
| Footer | Created by | `CreatedByAccount.fullName` | Order creator |
| Footer | Approved by | `OrderStatusLog.ActionByAccount.fullName` | Latest `order_sent` actor in active cycle |

## Active-Cycle Rule
- Active cycle starts from the latest `order_created`
- `Approved by` is resolved from the latest `order_sent` in that cycle
- Approval history before the latest `order_created` is ignored

## Query Shape
- Main order query reads:
  - `Order`
  - `Project`
  - `Project.Customer`
  - `CreatedByAccount`
- Extra parallel reads:
  - `OrderItem`
  - `OrderStatusLog`
- No migration needed
- No extra query, join, or association introduced for the description revisions
- `snapDisplaySpecification` was already selected by the existing `OrderItem` query

## Item Table Layout Contract
- Panel List and Accessories List use the same columns and widths:

| Column | Width |
| --- | ---: |
| `#` | 20 pt |
| `ITEM NAME` | 172 pt |
| `ITEM CODE` | 110 pt |
| `DESCRIPTION` | 120 pt |
| `QUANTITY` | 62 pt |
| `WEIGHT(KG)` | 56 pt |

- Shared cell gap: `3 pt`
- Left outer padding: `4 pt`
- Total occupied width: `562 pt`
- A4 content width: `563.28 pt`
- Remaining width: `1.28 pt`

## Important Special Cases
- `SELF_COLLECTION`
  - `Truck Capacity = SELF COLLECTION`
  - `Number Of Truck` hidden
  - shipping fields can become `-`
- `Approved by`
  - still can show on cancelled/rejected flows if active-cycle `order_sent` exists
- `Order.orderCode`
  - printed as-is in the PDF body
  - sanitized only for download filename, for example `ABCDEFGHIJKLMNO_2026_05_000001.pdf`
