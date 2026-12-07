# LEAD TIME & BLACKOUT (Order)

## Scope
Dokumen ini menjelaskan aturan validasi delivery date untuk Create/Update Order.

## Source of Truth
Data dibaca dari `tb_system_setting` dengan `status = ACTIVE`:

- `delivery.leadTimeDays` (INT)
- `delivery.blackoutValidationEnabled` (BOOL)

Jika setting tidak ada atau `INACTIVE`:

- `leadTimeDays = 0`
- `blackoutValidationEnabled = false`

## Lead Time Rule
- `deliveryStartDate >= todaySg + leadTimeDays`
- `deliveryEndDate >= deliveryStartDate`

Jika lead time tidak aktif/missing, sistem pakai `leadTimeDays = 0`.

## Blackout Rule
Blackout range disimpan di `tb_delivery_blackout` (`startDate`, `endDate`, `status`).

Validasi overlap blackout dijalankan hanya jika:
- `delivery.blackoutValidationEnabled` aktif (`ACTIVE` + value truthy)

Jika disabled:
- Create/Update Order tidak menolak tanggal yang overlap blackout.

## GetOrderConfig Behavior
- `leadTimeDays` mengikuti setting ACTIVE (fallback `0`).
- `BlackoutDates` dikembalikan hanya saat blackout validation enabled.
- Jika disabled, `BlackoutDates = []`.

## Timezone Rule
- Business rule dihitung di `Asia/Singapore`.
- Date-only format: `YYYY-MM-DD`.
- Datetime disimpan/ditransmisikan UTC.

## Optional Delivery Period

- Create DELIVERY accepts optional nullable `deliveryPeriod`: DAY, WEEK, MONTH.
  DAY ends on start; WEEK ends start + 6 calendar days; MONTH ends start + 1
  calendar month with month-end clamping and no subtraction of one day.
- Both endpoints are inclusive SG date-only strings. A supplied period requires
  an exact end-date match (422 on deliveryEndDate); missing/null preserves legacy
  valid ranges without imposing a new global maximum range.
- Existing lead-time and blackout rejection rules are unchanged. A blackout
  overlapping any part of the full window, including endpoints/interior, is invalid
  when enabled. Do not skip blocked days, auto-shift start, or auto-extend end.
- GET order config already provides the required earliest dates and blackout
  intervals. FE must validate the derived full range, not only the selected start.
- SELF_COLLECTION does not use Delivery period selection; valid stale create
  metadata is stored as NULL without reinterpreting collection dates.
- Update validates lead time/blackout only when start/end changes. Reconciliation
  of stored period alone is not a new schedule-validation trigger. See
  [edit schedule rules](cancel-edit/edit-order-flow.md#9-schedule-validation).

