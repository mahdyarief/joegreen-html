# BC Integration Log Center FE Smoke Test

Purpose: quick manual FE smoke checklist for Settings > BC Integration Logs after wiring the page to the generated backend SDK/API.

Scope: FE only. Backend/worker runtime checks, DB checks, and BC API smoke tests are tracked separately in `docs/navision/testing/log-center/bc-integration-log-center-e2e-checklist.md`.

## Prerequisites

- [ ] Backend is running with the latest BC Integration Log Center endpoints.
- [ ] Worker/integration is running if testing real pull/import/push execution.
- [ ] FE is running and points to the correct backend via `VITE_API_URL`.
- [ ] FE SDK has been regenerated from the latest backend API docs.
- [ ] Logged in as a user with `settings.system_setting.manage`.
- [ ] At least one `tb_bc_integration_runs` row exists for non-empty state testing.
- [ ] At least one failed or retry-scheduled run exists for retry action testing.
- [ ] Optional: at least one SO staging push run exists to verify push detail rows.
- [ ] Optional: at least one Production Entry push run exists to verify outbox-backed push details.

## Typecheck

- [ ] Run:

```bash
cd D:\Work\Nusantech\JoeGreen\QR\fe
yarn typecheck
```

Expected:

- [ ] No new TypeScript errors from BC Integration Logs page.
- [ ] If command fails, confirm failures are unrelated existing FE errors and not from:
  - `app/routes/_dashboard.settings.bc-integration-logs._index/integration-log-list.tsx`
  - `app/routes/_dashboard.settings.bc-integration-logs._index/route.tsx`
  - `app/routes/_dashboard.settings.bc-integration-logs._index/hooks/useBcIntegrationLogSearchParams.tsx`
  - `app/queries/bc-integration.ts`

## TC-01 Menu And Permission

Steps:

- [ ] Login as an admin user with `settings.system_setting.manage`.
- [ ] Open Settings menu.
- [ ] Click `BC Integration Logs`.

Expected:

- [ ] Page opens successfully.
- [ ] URL is `/settings/bc-integration-logs`.
- [ ] Page title is `BC Integration Logs`.
- [ ] Page description explains monitoring sync/import/push activity between E-Ordering and Business Central.
- [ ] No raw technical table names are shown in the first screen.

## TC-02 Permission Denied

Steps:

- [ ] Login as a user without `settings.system_setting.manage`.
- [ ] Try opening `/settings/bc-integration-logs`.

Expected:

- [ ] User cannot access the page.
- [ ] Existing permission guard behavior is shown.
- [ ] No API data is exposed.

## TC-03 Summary Cards

Steps:

- [ ] Open `/settings/bc-integration-logs`.
- [ ] Observe the four summary cards.

Expected:

- [ ] `Total Activities` card is shown.
- [ ] `In Progress` card is shown.
- [ ] `Needs Review` card is shown.
- [ ] `Failed / Retry` card is shown.
- [ ] Cards use white AntD card style with icon badge and subtle left accent.
- [ ] Values are loaded from the real summary API.
- [ ] Card counts update when filters are changed.

## TC-04 Filter Layout

Steps:

- [ ] Observe filter area.
- [ ] Use search input.
- [ ] Select date range.
- [ ] Select status.
- [ ] Select direction.
- [ ] Select data/domain.
- [ ] Select action.

Expected:

- [ ] Filters are arranged in two rows:
  - Row 1: Search + Date Range
  - Row 2: Status + Direction + Data + Action
- [ ] Search uses existing search icon.
- [ ] Select fields use existing arrow icon.
- [ ] Form uses filled variant.
- [ ] Changing any non-pagination filter resets page to 1.
- [ ] Query string is updated.
- [ ] List API is called with matching filter params.
- [ ] Summary API is called with matching filter params.

## TC-05 Table List

Steps:

- [ ] Check BC Integration Logs table.
- [ ] Verify visible columns.

Expected:

- [ ] Columns are shown:
  - Time
  - Activity
  - Direction
  - Status
  - Summary
  - Triggered By
  - Actions
- [ ] Time uses browser-local render format `DD MMM YYYY HH:mm`.
- [ ] No timezone label is shown for MVP.
- [ ] Activity shows admin-friendly label and secondary domain/action text.
- [ ] Status uses color tag.
- [ ] Summary shows total/success/failed/skipped counts when available.
- [ ] Pagination uses backend count and page/pageSize.
- [ ] No raw payload JSON is shown.

## TC-06 Table Header Tooltips

Steps:

- [ ] Hover table header info icons.
- [ ] Hover Status header info icon.

Expected:

- [ ] Activity tooltip explains integration activity.
- [ ] Direction tooltip explains BC to E-Ordering vs E-Ordering to BC.
- [ ] Summary tooltip explains counts and review needs.
- [ ] Triggered By tooltip explains schedule/system/admin source.
- [ ] Actions tooltip explains detail and retry action.
- [ ] Status tooltip lists:
  - Pending
  - Processing
  - Successful
  - Partially successful
  - Failed
  - Retry scheduled
  - Cancelled

## TC-07 Empty State

Steps:

- [ ] Apply filters that return no records.

Expected:

- [ ] Table shows `No BC integration activity yet`.
- [ ] Page does not crash.
- [ ] Summary cards reflect zero or filtered counts from API.

## TC-08 Detail Modal - Pull/Import

Steps:

- [ ] Open Detail action for a BC to E-Ordering pull/import run.

Expected:

- [ ] Modal title is `BC Activity Detail`.
- [ ] Activity, status, direction, triggered by, created, finished, summary, and last error fields are shown.
- [ ] Detail rows are loaded from detail API.
- [ ] Pull/import details show row-level sync logs when available.
- [ ] If no detail rows exist, modal shows `No details available for this activity`.
- [ ] Raw BC payload is not shown.
- [ ] Technical IDs are not primary visual information.

## TC-09 Detail Modal - Push SO

Steps:

- [ ] Open Detail action for an E-Ordering to BC Sales Order push run.

Expected:

- [ ] Modal shows run summary.
- [ ] SO staging item rows are shown when available.
- [ ] Row label includes order/external document and BSO line reference.
- [ ] Failed rows show last error message or error code.
- [ ] Technical reference is shown only as small secondary text.
- [ ] If summary count differs from detail row count, admin can still understand that detail rows are item-level logs.

## TC-10 Detail Modal - Push Production Output

Steps:

- [ ] Open Detail action for an E-Ordering to BC Production Output push run.

Expected:

- [ ] Modal shows run summary.
- [ ] Detail rows include one outbox-backed row, such as `Production Output`.
- [ ] Row status follows the outbox status.
- [ ] Row message shows sanitized error message/code, BC entry no, BC document no, or a generic processed message.
- [ ] Row reference shows BC entry no, BC document no, idempotency key, or outbox id.
- [ ] Raw `requestPayload` and `responsePayload` JSON are not shown.

## TC-11 Retry Action In Table

Steps:

- [ ] Find a failed or retry-scheduled retryable run.
- [ ] Hover Retry button.
- [ ] Click Retry.

Expected:

- [ ] Retryable button uses soft red outline/background.
- [ ] Retry API is called.
- [ ] Success notification says retry is queued.
- [ ] List and summary queries are invalidated/refetched.
- [ ] Detail query is invalidated/refetched if modal is open.

## TC-12 Non-Retryable Action In Table

Steps:

- [ ] Find a successful, processing, pending, cancelled, or non-retryable run.
- [ ] Hover Retry button.
- [ ] Click Retry.

Expected:

- [ ] Non-retryable button uses soft grey outline/background.
- [ ] Cursor is `not-allowed`.
- [ ] Tooltip explains retry is not available.
- [ ] No retry API call is made.
- [ ] UI does not show misleading success message.

## TC-13 Retry Action In Detail Modal

Steps:

- [ ] Open detail modal for a retryable failed run.
- [ ] Click Retry in modal footer.

Expected:

- [ ] Retry API is called.
- [ ] Button shows loading while retry request is pending.
- [ ] Success notification is shown.
- [ ] List, summary, and detail data are refreshed.

## TC-14 Loading And Error States

Steps:

- [ ] Reload page with slow network or backend temporarily unavailable.
- [ ] Open detail modal while detail API is loading.

Expected:

- [ ] Table shows loading state while list API is pending/refetching.
- [ ] Detail modal shows `Loading details...` while detail API is pending/refetching.
- [ ] Retry error shows error notification.
- [ ] Page does not crash if API returns empty `data` fields.

## TC-15 Regression Checks

Steps:

- [ ] Open other Settings page, such as Setting Calendar.
- [ ] Open Master Data Customer/Product BC sync pages.
- [ ] Open Order detail page with existing BC SO staging status.

Expected:

- [ ] Existing Settings sidebar remains usable.
- [ ] Existing BC customer/product sync pages still work.
- [ ] Existing SO staging retry from order detail still works.
- [ ] No visual regression from shared query helper changes.

## Known MVP Notes

- [ ] Detail endpoint is bounded by backend detail limit, currently 200 rows per detail collection.
- [ ] Detail table does not have separate pagination in MVP.
- [ ] Pull/import success rows may be summarized only and may not appear as detail rows.
- [ ] Push SO detail rows are item-level staging logs; process/create-SO step may be represented in summary/outbox metadata rather than as a row.
- [ ] Production Output push detail is represented by outbox metadata, not raw payload.
- [ ] Browser-local time is used for MVP; no timezone label is shown.
