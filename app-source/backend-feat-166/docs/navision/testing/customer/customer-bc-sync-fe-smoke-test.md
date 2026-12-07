# Customer BC Sync FE Smoke Test

Purpose: quick manual FE smoke checklist for the Customer BC sync PN revision.

Scope: FE only. Backend/worker automated tests, DB checks, and BC API smoke are tracked separately.

## Prerequisites

- [x] Backend is running with latest Customer BC sync changes.
- [x] Worker/integration is running if testing real import/sync execution.
- [x] FE is running and points to the correct backend via `VITE_API_URL`.
- [x] Optional FE debug mode: set `VITE_BC_CUSTOMER_IMPORT_DEBUG_ENABLED=true` to show the Import modal debug controls.
- [x] Restart the FE dev server after changing any Vite env file.
- [x] Logged in as a user with `master_data.customer.read`, `master_data.customer.update`, and `settings.system_setting.manage`.
- [x] At least one BC-linked customer exists.
- [x] At least one BC customer is available for search/import from BC UAT.

## TC-01 Customer List

Steps:

- [x] Open Customer List page.
- [x] Check visible columns and row actions.

Expected:

- [x] `CUSTOMER NO.` column is shown.
- [x] `BUSINESS REGISTRATION NO.` column is not shown on the list.
- [x] Old `REGISTRATION NUMBER` label is not shown for customer no.
- [x] `SOURCE` column/badge is not shown.
- [x] `externalKey` is not displayed.
- [x] Empty email/phone displays `-`.
- [x] `Add New Customer`, delete, bulk delete, and restore actions are not shown.
- [x] Detail, Projects, Users, and Edit actions still work according to permission.

## TC-02 Direct Add URL

Steps:

- [x] Open `/master-data/customer-management/add` directly.

Expected:

- [x] Create form is not shown.
- [x] Message `Customer Creation Is Disabled` is shown.
- [x] `Back to Customer List` returns to Customer List.
- [x] No `POST /v1/customer` request is sent.

## TC-03 Detail Page

Steps:

- [x] Open detail page for a BC-linked customer.

Expected:

- [x] `Source` badge/section is not shown.
- [x] Form is read-only.
- [x] `Customer No.` is shown and disabled.
- [x] `Business Registration No.` is shown and disabled.
- [x] `externalKey` is not displayed.

## TC-04 Edit Page

Steps:

- [x] Open edit page for a BC-linked customer.
- [x] Try editing BC-owned fields: Customer No., Business Registration No., PIC Name, Company, Phone, Email, Full Address, and Postal Code.
- [x] Edit `Status`.
- [x] Edit `Other Details`.
- [x] Save.

Expected:

- [x] `Source` badge/section is not shown.
- [x] BC-owned fields are disabled.
- [x] `Status` is editable.
- [x] `Other Details` is editable.
- [x] Save succeeds.
- [x] Request payload only includes `status` and `otherDetails`.
- [x] After reload, `Status` and `Other Details` are updated.
- [x] Later BC sync/import does not overwrite manually selected `Status`.

## TC-05 Sync From BC

Steps:

- [x] Open Customer List page.
- [x] Click `Sync From BC`.
- [x] Reload page after enqueue.

Expected:

- [x] Button is visible for user with `settings.system_setting.manage`.
- [x] Button enters loading state while enqueue request is pending.
- [x] Success toast title is `Customer sync queued`.
- [x] Button is disabled for local 30-second success cooldown.
- [x] Full-sync polling does not start from this button.
- [x] On reload, FE checks backend sync status.
- [x] Button is disabled only when backend reports CUSTOMER job `waiting` or `active`.
- [x] CUSTOMER `delayed` jobs do not keep the button disabled.

## TC-06 Import Modal Search

Steps:

- [x] Click `Import From BC`.
- [x] Click Search with all fields empty.
- [x] Search by `Customer No.` using prefix input, for example `C-000`.
- [x] Search by `Customer Name` using BC casing, for example `Sundry`.
- [x] Search by `Business Registration No.` using a partial value, for example `1994`.
- [x] Search by `Customer Name` with different casing, for example `sundry`, to confirm BC case-insensitive behavior.

Expected:

- [x] Modal title is `Import Customer From BC`.
- [x] Search fields are `Customer No.`, `Customer Name`, and `Business Registration No.`.
- [x] Helper text is visible and explains that `Customer Name` and `Business Reg. No.` search are case-insensitive partial searches.
- [x] Empty search shows validation error and does not send a BC search request.
- [x] Search is sent only after clicking Search, not while typing.
- [x] Search request URL uses named params, for example `customerNo=...&limit=50`; it does not use numeric params like `0=s&1=...`.
- [x] `Customer No.` search behaves as prefix match.
- [x] `Customer Name` search behaves as case-insensitive partial match.
- [x] `Business Registration No.` search behaves as case-insensitive partial match against BC `gstUEN`.
- [x] Search does not refetch unrelated queries such as profile, count, me, customer list, or sync status.
- [x] Result columns include Customer No., Customer Name, Business Registration No., Email, Phone, and Status.
- [x] Existing local rows show `Imported`; not-yet-imported rows show `New`.
- [x] Status column header has a hover tooltip explaining `New` and `Imported`.

## TC-07 Import Selection And Submit

Steps:

- [x] Search BC customers with enough `New` results.
- [x] Select up to 5 rows.
- [x] Try selecting a 6th row.
- [x] Import 1 customer.
- [x] Import 5 customers.

Expected:

- [x] Selection counter updates up to `5/5 selected`.
- [x] 6th selectable row is disabled.
- [x] Rows with status `Imported` are disabled for selection.
- [x] Rows without Customer No. are disabled for selection.
- [x] One import action is submitted per selected batch.
- [x] Modal stays open while importing.
- [x] Close button and mask close are disabled while importing.
- [x] Info toast title is `Importing Customers`.
- [x] FE polls import status every 5 seconds.
- [x] Completion toast is `Import Completed`, or `Import Completed With Notes` when worker result has missing/conflict/skipped/failed.
- [x] Customer list refreshes after completion.
- [x] Re-searching imported customer shows status `Imported`.

## TC-08 Import Timeout Or Failure

Steps:

- [x] Start import.
- [x] Simulate a job that does not finish within 60 seconds, or simulate backend/worker failure.

Expected:

- [x] Timeout stops polling after 60 seconds.
- [x] Timeout toast title is `Import Still Processing`.
- [x] Failure toast title is `Import Failed` or `Unable to Check Import Status`.
- [x] Import loading state stops.
- [x] User can retry after timeout/failure.

## TC-09 Optional FE Debug Import Scenarios

Steps:

- [x] Start FE with `VITE_BC_CUSTOMER_IMPORT_DEBUG_ENABLED=true`.
- [x] Open `Import From BC`.
- [x] Enable `Debug`.
- [x] Test scenarios: `Success`, `Slow Success 20s`, `Partial Success`, `Conflict`, `Failed`, `Timeout`, and `Empty Result`.

Expected:

- [x] Debug controls are hidden when `VITE_BC_CUSTOMER_IMPORT_DEBUG_ENABLED` is not `true`.
- [x] Debug search/import/status do not call BE or BC.
- [x] `Success` completes and shows `Import Completed` without notes.
- [x] `Slow Success 20s` remains processing before completing with `Import Completed`.
- [x] `Partial Success` shows `Import Completed With Notes` with one missing selected customer.
- [x] `Conflict` shows `Import Completed With Notes` with conflict count.
- [x] `Failed` shows `Import Failed`.
- [x] `Timeout` stops after 60 seconds and shows `Import Still Processing`.
- [x] `Empty Result` returns no table rows.

## TC-10 Permissions

Steps:

- [x] Login as a user with `master_data.customer.read` but without `settings.system_setting.manage`.
- [x] Open Customer List page.

Expected:

- [x] `Sync From BC` button is hidden.
- [x] `Import From BC` button is hidden.
- [x] FE does not call customer sync status endpoint.
- [x] Customer list still loads.

## TC-11 Print Order Registration Number

Steps:

- [x] Open/print an order for a BC-linked customer with `Business Registration No.` filled.

Expected:

- [x] Print Order label remains `Registration Number`.
- [x] Printed value uses customer `Business Registration No.`.
- [x] Printed value does not use local `Customer No.`.

## Notes

- [x] Customer create/delete are disabled in Admin for this PN revision.
- [x] Customer `Source` UI is hidden because Customer data is expected to come from BC.
- [x] Full Customer BC sync only enqueues and checks queue status; it does not poll completion.
- [x] Import From BC uses polling because it is a user-selected small batch import.
- [x] Import action supports max 5 customers per action.
- [x] Sync logs/conflict UI is not part of this FE smoke checklist.
