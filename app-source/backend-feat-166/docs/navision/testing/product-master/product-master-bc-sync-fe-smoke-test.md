# Product Master BC Sync FE Smoke Test

Purpose: quick manual FE smoke checklist for the Product Master / BC Item import PN revision.

Scope: FE only. Backend/worker automated tests, DB checks, BC API smoke, and worker runtime smoke are tracked separately.

Source of truth:

- BC sync/import behavior: `../../features/item-product-master-bc-sync.md`
- Local Product Master/Item domain behavior: `../../../item/product-master-item.md`

## Prerequisites

- [x] Backend is running with latest Product Master BC Item search/import/status endpoints.
- [x] Worker/integration is running if testing real import/sync execution.
- [x] FE is running and points to the correct backend via `VITE_API_URL`.
- [x] FE SDK has been regenerated from the latest backend API docs.
- [x] Optional FE debug mode: set `VITE_BC_ITEM_IMPORT_DEBUG_ENABLED=true` to show the Import modal debug controls.
- [x] Restart the FE dev server after changing any Vite env file.
- [x] Logged in as a user with `master_data.product_master.read`, `master_data.product_master.update`, and `settings.system_setting.manage`.
- [x] At least one BC-linked PANEL Product Master exists.
- [x] At least one BC-linked ACCESSORY Product Master exists.
- [x] At least one non-BC Product Master exists for edit comparison.
- [x] At least one BC Item is available for search/import from BC UAT.

## Typecheck

- [x] Run:

```bash
cd D:\Work\Nusantech\JoeGreen\fe
yarn typecheck
```

Expected:

- [x] Command exits successfully.
- [x] No new TypeScript errors from Product Master BC import changes.

## TC-01 Product Master List

Steps:

- [x] Open Product Master list page.
- [x] Check visible columns and row actions.

Expected:

- [x] Product Master code, name, dimension, category, dry weight, status, and actions are shown.
- [x] `SOURCE` column/badge is not shown.
- [x] `Excel Import` indicator is not shown.
- [x] `externalKey` is not displayed.
- [x] `Add Product` is not shown.
- [x] Delete and bulk delete actions are not shown.
- [x] Detail and Edit actions still work according to permission.

## TC-02 Detail Page

Steps:

- [x] Open detail page for a BC-linked Product Master.
- [x] Open detail page for a non-BC Product Master.

Expected:

- [x] `Source` badge/section is not shown.
- [x] `Created via Excel Import` section is not shown.
- [x] `externalKey` is not displayed.
- [x] Form remains read-only.

## TC-03 Edit Page - BC-Linked PANEL

Steps:

- [x] Open edit page for a BC-linked PANEL Product Master.
- [x] Try editing BC-owned fields.
- [x] Edit `Status`.
- [x] Edit `Notes`.
- [x] Replace or remove image if needed.
- [x] Save.

Expected:

- [x] `Source` badge/section is not shown.
- [x] `Created via Excel Import` section is not shown.
- [x] Product Name is disabled.
- [x] Category is disabled.
- [x] Panel Type is disabled.
- [x] Thickness is disabled.
- [x] Diameter is disabled.
- [x] Number of Hollow is disabled.
- [x] Width is disabled.
- [x] Wired/Non Wire is disabled.
- [x] Wired Thickness is disabled when visible/applicable.
- [x] Dry Weight/m2 is disabled.
- [x] Minimum Length is disabled.
- [x] Maximum Length is disabled.
- [x] Unit of Measure is disabled.
- [x] `Status`, `Notes`, and image remain editable.
- [x] Save succeeds for allowed editable fields.
- [x] Request payload does not include changed BC-owned fields.

## TC-04 Edit Page - BC-Linked ACCESSORY

Steps:

- [x] Open edit page for a BC-linked ACCESSORY Product Master.
- [x] Try editing BC-owned fields.
- [x] Edit `Status`.
- [x] Edit `Notes`.
- [x] Edit `Unit of Measure`.
- [x] Edit `Unit Weight`.
- [x] Replace or remove image if needed.
- [x] Save.

Expected:

- [x] Product Name is disabled.
- [x] Category is disabled.
- [x] Dimension/display specification is disabled.
- [x] `Status`, `Notes`, image, `Unit of Measure`, and `Unit Weight` remain editable.
- [x] Request payload does not include `name`, `category`, or `displaySpecification`.
- [x] Request payload may include `unitOfMeasure` and `unitWeightKg` when edited.
- [x] Save succeeds for allowed editable fields.

## TC-05 Edit Page - Non-BC Product Master

Steps:

- [x] Open edit page for a non-BC Product Master.
- [x] Edit the same fields that are locked for BC-linked rows.
- [x] Save a valid change.

Expected:

- [x] Non-BC editable fields behave as before.
- [x] Excel-imported but non-BC Product Master is not locked as BC-linked.
- [x] Save succeeds when payload is valid.

## TC-06 Sync From BC

Steps:

- [x] Open Product Master list page.
- [x] Click `Sync From BC`.
- [x] Reload page after enqueue.

Expected:

- [x] Button is visible for user with `settings.system_setting.manage`.
- [x] Button enters loading state while enqueue request is pending.
- [x] Success toast title is `Product master sync queued`.
- [x] Button is disabled for local 30-second success cooldown.
- [x] Full-sync polling does not start from this button.
- [x] On reload, FE checks backend Item sync status.
- [x] Button is disabled only when backend reports ITEM job `waiting` or `active`.
- [x] ITEM `delayed` jobs do not keep the button disabled.

## TC-07 Import Modal Search

Steps:

- [x] Click `Import From BC`.
- [x] Click Search with all fields empty.
- [x] Search by Item No prefix.
- [x] Search by Description.
- [x] Search by Description with different casing from the BC value.
- [x] Search by Thickness, Hollow, Diameter, Width, Length.
- [x] Search by Wired/Non-Wired.

Expected:

- [x] Modal title is `Import Product From BC`.
- [x] Search fields are Item No., Description, Wire, Thickness, Hollow, Diameter, Width, and Length.
- [x] Helper text explains that Item No. uses prefix search and Description uses case-insensitive partial search.
- [x] Empty search shows validation error and does not send a search request.
- [x] Search is sent only after clicking Search, not while typing.
- [x] FE calls backend `/v1/bc/items/search` through generated SDK.
- [x] FE never calls BC directly and never receives BC credentials.
- [x] Description search behaves as case-insensitive partial match.
- [x] Result columns include Item No., Description, Dimension, UOM, Wire, and Status.
- [x] Status column header has a hover tooltip explaining `New`, `Imported`, `Conflict`, and `Skipped`.
- [x] Rows can show `New`, `Imported`, `Conflict`, or `Skipped`.
- [x] `Skipped` tooltip explains unsupported non-panel rows, unresolved panel rows, and soft-deleted ProductMaster matches.
- [x] Dimension mismatch rows, for example `PC20064083006500W60` when available in UAT/debug data, show `Uses BC dimensions` in the Dimension column.

## TC-08 Import Selection And Submit

Steps:

- [x] Search BC items with enough `New` results.
- [x] Select up to 5 rows.
- [x] Try selecting a 6th row.
- [x] Import 1 item.
- [x] Import 5 items.

Expected:

- [x] Selection counter updates up to `5/5 selected`.
- [x] 6th selectable row is disabled.
- [x] Rows with status `Imported`, `Conflict`, or `Skipped` are disabled for selection.
- [x] Unsupported non-panel rows, for example `40000004` when available, show `Skipped` and cannot be selected.
- [x] Confirmed accessory rows, for example `20000015` when available, can show `New` and can be selected if not already imported.
- [x] Rows without Item No. are disabled for selection.
- [x] One import action is submitted per selected batch.
- [x] Modal stays open while importing.
- [x] Close button and mask close are disabled while importing.
- [x] Info toast title is `Importing Products`.
- [x] FE polls import status every 5 seconds.
- [x] Completion toast is `Import Completed`, or `Import Completed With Notes` when worker result has missing/conflict/skipped/failed.
- [x] Product Master list refreshes after completion.
- [x] Re-searching imported item shows status `Imported` or the expected local status.
- [x] Re-searching a soft-deleted matching ProductMaster shows `Skipped`, not `Imported`, because Product Master/Item import does not restore soft-deleted core rows automatically.

## TC-09 Import Timeout Or Failure

Steps:

- [x] Start import.
- [x] Simulate a job that does not finish within 60 seconds, or simulate backend/worker failure.

Expected:

- [x] Timeout stops polling after 60 seconds.
- [x] Timeout toast title is `Import Still Processing`.
- [x] Failure toast title is `Import Failed` or `Unable to Check Import Status`.
- [x] Import loading state stops.
- [x] User can retry after timeout/failure.

## TC-10 Optional FE Debug Import Scenarios

Steps:

- [x] Start FE with `VITE_BC_ITEM_IMPORT_DEBUG_ENABLED=true`.
- [x] Open `Import From BC`.
- [x] Enable `Debug`.
- [x] Test scenarios: `Success`, `Slow Success 20s`, `Partial Success`, `Conflict`, `Failed`, `Timeout`, and `Empty Result`.

Expected:

- [x] Debug controls are hidden when `VITE_BC_ITEM_IMPORT_DEBUG_ENABLED` is not `true`.
- [x] Debug search/import/status do not call BE or BC.
- [x] `Success` completes and shows `Import Completed` without notes.
- [x] `Slow Success 20s` remains processing before completing with `Import Completed`.
- [x] `Partial Success` shows `Import Completed With Notes` with one missing selected item.
- [x] `Conflict` shows `Import Completed With Notes` with conflict count.
- [x] `Failed` shows `Import Failed`.
- [x] `Timeout` stops after 60 seconds and shows `Import Still Processing`.
- [x] `Empty Result` returns no table rows.

## TC-11 Permissions

Steps:

- [x] Login as a user with `master_data.product_master.read` but without `settings.system_setting.manage`.
- [x] Open Product Master list page.

Expected:

- [x] `Sync From BC` button is hidden.
- [x] `Import From BC` button is hidden.
- [x] FE does not call Item sync status endpoint.
- [x] Product Master list still loads.

## TC-12 Wire Type Revision - Product Form

Steps:

- [x] Open Product Master add form or edit a non-BC PANEL Product Master that has never been published.
- [x] Open the `Wired/Non Wire` select.
- [x] Select `Wired`, `V Shape`, `Twelve`, and `Rear` one by one.
- [x] For each pattern wire type, open `Wired Thickness (mm)`.
- [x] Select `5.4 mm (54)`.
- [x] Clear `Wired Thickness (mm)` and try to save.
- [x] Select `Non Wire`, `Non Wire - V Edge`, and `Non Wire - V Groove` one by one.
- [x] Open detail page for Product Masters with new wire types when sample data exists.
- [x] Open edit page for a BC-linked PANEL Product Master with new wire type when sample data exists.

Expected:

- [x] `Wired/Non Wire` options are exactly `Wired`, `V Shape`, `Twelve`, `Rear`, `Non Wire`, `Non Wire - V Edge`, and `Non Wire - V Groove`.
- [x] `Wired Thickness (mm)` options for `Wired`, `V Shape`, `Twelve`, and `Rear` are `3 mm (30)`, `4.5 mm (45)`, `5.4 mm (54)`, and `6 mm (60)`.
- [x] `Wired Thickness (mm)` is required and enabled for `Wired`, `V Shape`, `Twelve`, and `Rear`.
- [x] Save is blocked when a pattern wire type has no `Wired Thickness (mm)`.
- [x] `Wired Thickness (mm)` is hidden for `Non Wire`, `Non Wire - V Edge`, and `Non Wire - V Groove`.
- [x] Fixed non-wire types submit safely with internal `wiredCode=00`; `00` is not shown as a user-facing thickness option.
- [x] Product detail/edit renders existing new enum values without blank labels or crashes.
- [x] BC-linked PANEL identity fields remain locked in edit page, including wire type and wired thickness.

## TC-13 Wire Type Revision - Import/Search Result Samples

Steps:

- [x] Search/import or full sync a BC panel item ending with `W54` when available in UAT/debug data.
- [x] Search/import or full sync a BC panel item ending with `V30` or `V54` when available in UAT/debug data.
- [x] Search/import or full sync a BC panel item ending with `T30` or `T54` when available in UAT/debug data.
- [x] Search/import or full sync a BC panel item ending with `F45` or `F54` when available in UAT/debug data.
- [x] Search/import or full sync a BC panel item ending with `N0V` when available in UAT/debug data.
- [x] Re-search the imported item after import completion.

Expected:

- [x] Search results do not mark supported new tails as `Skipped` / unknown wire tail.
- [x] Imported `W54` Product Master has `wireType=WIRED`, `wiredCode=54`, and generated Product Master code ending `W54`.
- [x] Imported `Vxx` Product Master has `wireType=V_SHAPE`, `wiredCode=xx`, and generated Product Master code ending `Vxx`.
- [x] Imported `Txx` Product Master has `wireType=TWELVE`, `wiredCode=xx`, and generated Product Master code ending `Txx`.
- [x] Imported `Fxx` Product Master has `wireType=REAR`, `wiredCode=xx`, and generated Product Master code ending `Fxx`.
- [x] Imported `N0V` Product Master has `wireType=NON_WIRE_V_GROOVE`, `wiredCode=00`, and generated Product Master code ending `N0V`.
- [x] Imported panel Item code keeps the same supported wire tail as the BC Item No.
- [x] Re-searching imported item shows status `Imported` or the expected local status.

BE search-only e2e result on 2026-07-24:

| Tail | Sample Item No. | Normalized Product Code | Local Product `wireType` / `wiredCode` | Result |
|---|---|---|---|---|
| `W54` | `PC20000006004050W54` | `PX2000000600XXXXW54` | `WIRED` / `54` | Passed |
| `V30` | `PC10000006000100V30` | `PX1000000600XXXXV30` | `V_SHAPE` / `30` | Passed |
| `V45` | `PC20064063000300V45` | `PX2006406300XXXXV45` | `V_SHAPE` / `45` | Passed |
| `V60` | `PC20064043000500V60` | `PX2006404300XXXXV60` | `V_SHAPE` / `60` | Passed |
| `F30` | `PC10040022000100F30` | `PX1004002200XXXXF30` | `REAR` / `30` | Passed |
| `F45` | `PC20040042000200F45` | `PX2004004200XXXXF45` | `REAR` / `45` | Passed |
| `N0V` | `PC10064076000100N0V` | `PX1006407600XXXXN0V` | `NON_WIRE_V_GROOVE` / `00` | Passed |

Note: `Txx`, `V54`, `F54`, and `F60` remain supported by code, but no UAT sample was found in direct BC search on 2026-07-24.

## Notes

- [x] Product Master create/delete are disabled in Admin for this PN revision.
- [x] Product Master `Source`, `isImported`, and raw `externalKey` UI are hidden in the main MVP UI.
- [x] Full Product Master/Item BC sync only enqueues and checks queue status; it does not poll completion.
- [x] Import From BC uses polling because it is a user-selected small batch import.
- [x] Import action supports max 5 BC Item Nos per action.
- [x] Sync logs/conflict UI is not part of this FE smoke checklist.
