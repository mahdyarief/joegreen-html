# Order Print Layout Source Of Truth

## Figma Reference
- File: `joe_pdf`
- File key: `3QN0l8EZPocO0aMrRruoxR`
- Current screens used:
  - page 1: `A4 - 9`, node `95:2153`
  - page 2: `A4 - 10`, node `91:5834`

## Final Visual Structure

### Header
- Green banner
- Logo on the left
- `Customer Purchase Order` below logo
- Truck image on the right

### Top Summary Area
- Two major columns

#### Left Column
- `Company Detail`
  - Company Name
  - Registration Number
  - Company Address
  - Company Phone
- `Shipping Detail`
  - Project Name
  - Shipping Address
  - Postal Code
  - Contact Person & Phone

#### Right Column
- `Order Detail`
  - Order Date
  - Customer PO
  - Order ID
  - Truck Capacity
  - Number Of Truck
  - Delivery Period
  - Order Status

### Date Display
- `Order Date`: `dd-MM-yyyy`
- `Delivery Period` with different dates: `dd-MM-yyyy - dd-MM-yyyy`
- `Delivery Period` with identical dates: one `dd-MM-yyyy` value

## Footer
- Divider line above footer
- Footer sits on the left block width, not full page width
- Only two rows:
  - `Created by`
  - `Approved by`

## Table Notes
- Panel List and Accessories List use the same columns:
  - `#`
  - `ITEM NAME`
  - `ITEM CODE`
  - `DESCRIPTION`
  - `QUANTITY`
  - `WEIGHT(KG)`
- Both tables use the final width grid `20 / 172 / 110 / 120 / 62 / 56` pt.
- Shared cell gap is `3 pt`.
- Both tables occupy `562 pt` of the `563.28 pt` A4 content width.
- Panel and accessory descriptions come from `OrderItem.snapDisplaySpecification`.
- Current implementation intentionally keeps the safer dynamic row engine for:
  - long item names
  - long descriptions
  - long codes
  - quantities up to 10 digits in debug hardening data
  - pagination

## Robustness Rules We Intentionally Keep
- Dynamic row height for summary rows
- Dynamic row height for table rows
- Page-safe summary/footer handling
- Long value wrapping after `:`
- Existing non-repeating table-header behavior across page breaks
- Safer rendering for stress scenarios over strict pixel-hardcoding

## SELF_COLLECTION Rule
- Keep `Shipping Detail` visible
- Keep `Project Name`
- Shipping fields may show `-`
- `Truck Capacity = SELF COLLECTION`
- `Number Of Truck` hidden

## Contact Person & Phone Display
- Display `Order.shippingName` when present
- Display `-` when shipping name is empty
- Deprecated `Order.shippingPhone` is not printed

## Manual Verification
- Confirmed safe by the user on 2026-08-20.
- Verified scenarios include normal, long content, many accessories, stress, hardening, and self collection.
- No visual limitation was reported for title fit, wrapping, table alignment, quantity width, pagination, total weight, or footer placement.

## What Is Deliberately Not Reintroduced
- Old top layout:
  - `Order Detail` + `Shipping Address` full-width structure
- Old footer fields:
  - `Ordered By`
  - `Company`
  - `Order Placed At`
  - `Confirmed At`
- Removed top fields:
  - `Project Code`
  - `Customer Creator`
  - old `Name / Phone / Other Details / Full Address` grouping
