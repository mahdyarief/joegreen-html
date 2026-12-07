# BSO As Project E2E Smoke Test

Purpose: manual end-to-end checklist for the current Business Central BSO-as-Project MVP.

Scope:
- FE Project Management, Project detail, and Allowed Products.
- Backend Project/BC integration APIs.
- Worker Customer/Item/BSO pull sync and selected Project import.
- Optional SO sanity only verifies that active allowed products can be used by Order create. SO staging details are covered by the SO-specific smoke tests.

Out of scope:
- BC SO staging POST/process-function behavior.
- Production Order / Production Output flow.
- Customer-facing SO BC technical detail cleanup.

SQL helper:
- `docs/navision/testing/project/bso-as-project-manual-test-helper.sql.txt`
- Use this helper for candidate discovery, import reset, sync-all consistency checks, and local mutation fixtures.
- The helper contains destructive sections, but they are guarded by `@ALLOW_DELETE` and `@ALLOW_MUTATION`, both defaulting to `0`.
- Do not run a destructive section against a Project that already has SO.

## Current Business Rules

- BC Blanket Sales Order Header is the Project source.
- `Project.code` is BC BSO `projectcode`.
- BC BSO `no` is stored separately as `Project.bcBlanketOrderNo`.
- `Project.externalKey` remains `BC:BSO:{no}`.
- `Project.name` is BC BSO `projectName`, falling back to `projectcode`, then BSO `no`.
- Project Customer comes from BC BSO `sellToCustomerNo`.
- `siteAddress` is populated from `shipToAddress2` only, with `'-'` fallback when empty.
- `postalCode` is populated from `shipToPostCode`.
- `shipToContact` is populated from `shipToContact`.
- `siteAddress`, `postalCode`, and `shipToContact` remain editable for MVP, but BC import/sync overwrites them.
- `notes` remains local-owned.
- Project allowed products are generated from mapped active BSO lines.
- Manual Project create/delete is unavailable.
- Manual allowed-product add/remove is unavailable for BC-owned Projects.
- Self-collection toggle remains editable for existing allowed products when permission allows it.

## Prerequisites

- [ ] Backend is running with latest BSO-as-Project changes.
- [ ] Worker/integration is running.
- [ ] FE is running and points to the correct backend via `VITE_API_URL`.
- [ ] Backend migrations are applied.
- [ ] Backend `public/api-docs.json` is regenerated after the latest backend changes.
- [ ] FE SDK is regenerated from the latest backend Swagger.
- [ ] BC Sales company env is configured:
  - [ ] `BC_SALES_COMPANY_ID`
  - [ ] `BC_TENANT_ID`
  - [ ] `BC_ENVIRONMENT`
  - [ ] `BC_CLIENT_ID`
  - [ ] `BC_CLIENT_SECRET`
- [ ] Worker env contains conservative BSO sync sizes:
  - [ ] `BC_BSO_PULL_SYNC_PAGE_SIZE=100`
  - [ ] `BC_BSO_PULL_SYNC_CHUNK_SIZE=100`
- [ ] Confirm current unmapped-line mode:
  - [ ] `PROJECT_BSO_SKIP_UNMAPPED_LINES=true` for resilient UAT smoke, or
  - [ ] `PROJECT_BSO_SKIP_UNMAPPED_LINES=false` for strict negative validation smoke.
- [ ] Logged in as an internal/admin user with:
  - [ ] `settings.system_setting.manage`
  - [ ] `master_data.project.read`
  - [ ] `master_data.project.update`
  - [ ] `master_data.project.read_allowed_product`
  - [ ] `master_data.project.manage_allowed_product`

## Recommended UAT Data

Use this data when available so smoke results are comparable.

### Customer

- Customer name: `Shanghai Baoye (Cambodia) Co., Ltd`
- Customer no / registration number: `C-00006`

### Dynamic Candidate

Use the SQL helper Section `01. Find candidate BSO from local BC copy` when the fixed UAT data below is not suitable.

Candidate preference:
- Has no local SO.
- Has active mapped BSO lines.
- Has panel and accessory/raw-material-like lines when available.
- Has Customer available locally, or Customer can be auto-imported during Project import.

### Happy Path Project

- BC Project/BSO No: `BSO-JGP26-00001`
- Customer No: `C-00006`
- Expected mapped products:
  - `10000001` / Raw Material - OPC Cement
  - `10000002` / Raw Material - Fine Sand

### Panel / Unmapped-Line Test

- BC Project/BSO No: `BSO-JGP18-00001`
- Customer No: `C-00006`
- Known unmapped lines in local master data:
  - `20000001` - Accessories - Joe Bond Adhesive
  - `20000004` - Accessories - Stopper Cap 60mm
  - `PC10064076001250N0V` - Joe Green Wall Panel - V-Groove Hollow, length 1250
  - `PC10064076001025N0V` - Joe Green Wall Panel - V-Groove Hollow, length 1025

## TC-01 Master Data Sync Prerequisites

Steps:

- [ ] Open Product Master / BC Item sync surface, or use the matching backend manual sync endpoint.
- [ ] Run Customer sync/import if local Customer data may be stale.
- [ ] Run Item/Product sync/import if local Product Master mapping may be stale.

Expected:

- [ ] Customer `C-00006` exists locally.
- [ ] BC Item/Product rows needed by the target BSO exist locally where expected.
- [ ] Item/Product sync finishes without blocking errors.
- [ ] If some BSO line items remain unmapped, they are known and tracked as expected test data.

## TC-01A SQL Candidate And Baseline

Steps:

- [ ] Open `docs/navision/testing/project/bso-as-project-manual-test-helper.sql.txt`.
- [ ] Run Section `00. Parameters`.
- [ ] Run Section `01. Find candidate BSO from local BC copy`.
- [ ] Pick a BSO with no SO, then set `@BSO_NO`.
- [ ] Run Section `02. Inspect selected BSO`.

Expected:

- [ ] Candidate has `orderCount = 0` for import cleanup tests.
- [ ] Candidate has at least one active mapped BSO line.
- [ ] Candidate Customer can be resolved by `sellToCustomerNo`.
- [ ] Candidate detail shows BSO header, BSO lines, mapping status, and current Project state if any.

## TC-02 Sync Projects From BC

Steps:

- [ ] Run SQL helper Section `05. Sync all before/after global counts` before sync and save the output.
- [ ] Open Project Management.
- [ ] Confirm `Add New Project` action is not shown.
- [ ] Click `Sync Projects From BC`.
- [ ] Wait for sync to finish, or check queue/log center status.
- [ ] Refresh Project Management.
- [ ] Run SQL helper Section `05. Sync all before/after global counts` after sync.
- [ ] Run SQL helper Section `06. Sync all consistency checks`.

Expected:

- [ ] Sync action queues `BC_BSO_PULL_SYNC`.
- [ ] FE does not call `GET /v1/dropdown/bc/blanket-sales-orders`.
- [ ] BC BSO reference rows are synced in backend/worker.
- [ ] BSO headers are materialized into Projects.
- [ ] Existing Projects with the same BSO identity are updated, not duplicated.
- [ ] BC-sourced editable Project fields are overwritten from BC:
  - [ ] `siteAddress`
  - [ ] `postalCode`
  - [ ] `shipToContact`
- [ ] Local `notes` remains preserved.
- [ ] Local-edited `status` remains unless source BSO is missing from a full sync.
- [ ] If a BSO no longer exists in BC during full sync, the local BC-owned Project is set `INACTIVE`, not deleted.
- [ ] Sync-all consistency checks return 0 critical mismatch rows.

## TC-03 Import Project From BC

Steps:

- [ ] If retesting from a clean local Project state, run SQL helper Section `03. Cleanup selected Project for import retest` with `@ALLOW_DELETE = 1`.
- [ ] Keep `@DELETE_BSO_COPY = 0` for normal import retest, or set it to `1` only when you want to force a fresh local BSO copy.
- [ ] Open Project Management.
- [ ] Click `Import From BC`.
- [ ] Search by Project Code prefix, for example a known BC `projectcode`.
- [ ] Search by BSO No prefix, for example `BSO-JGP26`.
- [ ] Search by Project Name, including names that may contain quotes.
- [ ] Search by Project Name with different casing from the BC value.
- [ ] Search by Customer No prefix, for example `C-00006`.
- [ ] Select up to 5 Projects.
- [ ] Submit import.
- [ ] Poll until import status is finished.
- [ ] Open the imported Project detail.
- [ ] Run SQL helper Section `04. Verify selected BSO materialized into Project`.

Expected:

- [ ] Search uses `GET /v1/bc/projects/search`.
- [ ] Search reads BC directly and does not create local rows.
- [ ] Helper text explains that Project Code, BSO No, and Customer No use prefix search, while Project Name uses case-insensitive partial search.
- [ ] Project Name search behaves as case-insensitive partial match.
- [ ] Search result row key is stable by BSO `no`.
- [ ] Import uses `POST /v1/bc/projects/import`.
- [ ] Import status uses `GET /v1/bc/projects/import/:jobId/status`.
- [ ] Import payload contains selected BSO Nos only.
- [ ] Imported Project has:
  - [ ] `Project.code = BC projectcode`
  - [ ] `Project.bcBlanketOrderNo = BSO No`
  - [ ] `Project.name = projectName || projectcode || BSO No`
  - [ ] Customer resolved from `sellToCustomerNo`
  - [ ] `externalKey` set internally for BC ownership
  - [ ] Site Address from `shipToAddress2`
  - [ ] Postal Code from `shipToPostCode`
  - [ ] Ship-to Contact from `shipToContact`
- [ ] If Customer is missing locally, worker auto-imports the Customer first, then materializes the Project.
- [ ] FE does not submit or depend on `BcBlanketSalesOrderId`.
- [ ] Selected-BSO consistency checks return 0 critical mismatch rows.

## TC-04 Project List And Deprecated Actions

Steps:

- [ ] Open Project Management.
- [ ] Check header actions.
- [ ] Check row actions.
- [ ] Open `/master-data/project-management/add` directly.
- [ ] Open a Customer detail page and check the Projects section.

Expected:

- [ ] `Import From BC` is available for users with `settings.system_setting.manage`.
- [ ] `Sync Projects From BC` is available for users with `settings.system_setting.manage`.
- [ ] `Add New Project` is not shown as an active action.
- [ ] Project delete action is not shown as an active action.
- [ ] Project list checkbox selection for legacy delete is not shown.
- [ ] Direct add route shows an unavailable state.
- [ ] Direct add route does not render the legacy create form.
- [ ] Direct add route does not call `POST /v1/projects`.
- [ ] Customer detail `Add Project` shortcut is not shown.

## TC-05 Project Detail

Steps:

- [ ] Open a BC-owned Project detail.
- [ ] Open the Overview tab.
- [ ] Inspect Project Information.

Expected:

- [ ] Project Information is shown.
- [ ] `PROJECT CODE` is BC `projectcode`, not BSO No.
- [ ] `BSO NO` is shown separately from Project Code.
- [ ] `PROJECT NAME` is BC `projectName` or falls back to Project Code, then BSO No.
- [ ] Customer info is shown.
- [ ] Local fields are shown:
  - [ ] Site Address
  - [ ] Postal Code
  - [ ] Ship-to Contact
  - [ ] Notes
  - [ ] Status
- [ ] Legacy `BC Blanket Sales Order` section is not shown.
- [ ] `BcBlanketSalesOrderId` is not shown.
- [ ] Raw payload, quantity, and outstanding quantity are not shown.

## TC-06 Edit Project Local Fields

Steps:

- [ ] Open edit page for a BC-owned Project.
- [ ] Check Project Code, Project Name, and Customer fields.
- [ ] Edit Site Address.
- [ ] Edit Postal Code.
- [ ] Edit Ship-to Contact.
- [ ] Edit Notes.
- [ ] Edit Status if allowed.
- [ ] Save.
- [ ] Reopen detail.
- [ ] Optionally inspect network payload.

Expected:

- [ ] Project Code is disabled/read-only.
- [ ] Project Name is disabled/read-only.
- [ ] Customer is disabled/read-only.
- [ ] Site Address shows hint: `This field may be overwritten by the next Business Central sync.`
- [ ] Postal Code shows hint: `This field may be overwritten by the next Business Central sync.`
- [ ] Ship-to Contact shows hint: `This field may be overwritten by the next Business Central sync.`
- [ ] Request payload only includes:
  - [ ] `status`
  - [ ] `siteAddress`
  - [ ] `postalCode`
  - [ ] `shipToContact`
  - [ ] `notes`
- [ ] Request payload does not include:
  - [ ] `code`
  - [ ] `name`
  - [ ] `CustomerId`
  - [ ] `BcBlanketSalesOrderId`
  - [ ] `bcBlanketOrderNo`
- [ ] Save succeeds.
- [ ] Updated local fields appear on detail.
- [ ] Allowed products remain generated from BSO lines.

## TC-06A BC Sync Overwrites BC-Sourced Editable Fields

Steps:

- [ ] Set `@BSO_NO` to the selected imported/synced Project.
- [ ] Run SQL helper Section `07. Dirty local-owned Project fields` with `@ALLOW_MUTATION = 1`.
- [ ] Run Project import for that BSO, or run full Project sync.
- [ ] Run SQL helper Section `02. Inspect selected BSO`.

Expected:

- [ ] `siteAddress` is overwritten from BC `shipToAddress2`.
- [ ] `postalCode` is overwritten from BC `shipToPostCode`.
- [ ] `shipToContact` is overwritten from BC `shipToContact`.
- [ ] `notes` remains the locally mutated value.
- [ ] BC-owned fields such as Project code/name/BSO No still follow BSO source rules.

## TC-07 Allowed Products

Steps:

- [ ] Open a BC-owned Project detail.
- [ ] Open Allowed Products.
- [ ] Inspect table columns.
- [ ] Expand a row with BSO lines.
- [ ] Hover or inspect the Status tooltip.

Expected:

- [ ] Allowed Product table loads.
- [ ] Table does not show `SOURCE`.
- [ ] Table does not show `WEIGHT (KG)`.
- [ ] Table shows `BSO Lines` count.
- [ ] Rows with `bsoLineSummary` are expandable.
- [ ] Expanded row shows:
  - [ ] BSO No
  - [ ] BSO Line No
  - [ ] BC Item No
  - [ ] Length
  - [ ] Status
- [ ] Status supports:
  - [ ] `ACTIVE`: line still exists from latest BC Project sync/import and can be used for SO.
  - [ ] `INACTIVE`: line is retained for visibility/history but is not selectable for SO.
- [ ] Expanded row does not show quantity or outstanding quantity.
- [ ] Expanded table header and body spacing are visually comfortable and not clipped.

## TC-08 Allowed Product Lock And Self Collection

Steps:

- [ ] Open Allowed Products for a BC-owned Project.
- [ ] Check manual product add/remove UI.
- [ ] Check row selection.
- [ ] Toggle self-collection on an allowed product.
- [ ] Refresh and reopen Allowed Products.
- [ ] Repeat with a user without manage permission if available.

Expected:

- [ ] Manual product add/remove UI is hidden or disabled for BC-owned Projects.
- [ ] Row selection for manual add/remove is unavailable.
- [ ] Backend rejects direct manual add/remove for BC-owned Projects.
- [ ] Self-collection toggle remains available when user has manage permission.
- [ ] Self-collection toggle persists after refresh.
- [ ] Self-collection toggle is disabled when user does not have manage permission.

## TC-09 Unmapped Lines Behavior

Steps:

- [ ] Confirm `PROJECT_BSO_SKIP_UNMAPPED_LINES` value.
- [ ] Search/import or sync `BSO-JGP18-00001`, or another BSO with known unmapped lines.
- [ ] Check Project and Allowed Products result.
- [ ] Check log center or worker logs for skipped/conflict details.

Expected when `PROJECT_BSO_SKIP_UNMAPPED_LINES=true`:

- [ ] Import/sync can still materialize the Project.
- [ ] Mapped BSO lines become allowed products.
- [ ] Unmapped BSO lines are skipped.
- [ ] Unmapped BSO lines do not appear as selectable products.
- [ ] Skipped unmapped lines are visible in integration logs/worker summary.

Expected when `PROJECT_BSO_SKIP_UNMAPPED_LINES=false`:

- [ ] Import/sync reports a clear conflict/failure for unmapped BSO lines.
- [ ] Project materialization for that BSO is blocked.
- [ ] Error message is clear enough for admin/internal troubleshooting.

## TC-10 Full Sync Inactive Lifecycle

Steps:

- [ ] Use only a disposable local/UAT smoke database.
- [ ] Pick a BC-owned Project that came from BSO sync/import and has no SO.
- [ ] Run SQL helper Section `09. Add fake extra BSO line under selected BSO` with `@ALLOW_MUTATION = 1`.
- [ ] Run SQL helper Section `10. Add fake missing-from-BC BSO and Project` with `@ALLOW_MUTATION = 1`.
- [ ] Run `Sync Projects From BC`.
- [ ] Refresh Project detail/list.
- [ ] Run SQL helper Section `11. Post-sync verify fake mutation lifecycle`.
- [ ] Run SQL helper Section `06. Sync all consistency checks`.

Expected:

- [ ] Missing BSO header does not hard-delete local Project.
- [ ] BC-owned Project is marked `INACTIVE`.
- [ ] Missing/deactivated BSO lines mark corresponding Project-BSO line mappings `INACTIVE`.
- [ ] Allowed Products can still show inactive line history for internal visibility.
- [ ] Order create product selection does not use inactive BSO line mappings.
- [ ] Fake extra local BSO line under the selected real BSO becomes inactive after full sync.
- [ ] Fake missing-from-BC Project with prefix `BSO-LOCAL-FAKE-` becomes `INACTIVE` after full sync.
- [ ] Cleanup fake data with SQL helper Section `12. Cleanup fake manual-test data` after evidence is captured.

## TC-10A BC-Owned Field Restoration

Steps:

- [ ] Set `@BSO_NO` to the selected imported/synced Project.
- [ ] Run SQL helper Section `08. Dirty BC-owned local fields` with `@ALLOW_MUTATION = 1`.
- [ ] Run Project import for that BSO, or run full Project sync.
- [ ] Run SQL helper Section `02. Inspect selected BSO`.
- [ ] Run SQL helper Section `04. Verify selected BSO materialized into Project`.

Expected:

- [ ] Project code is restored from BC `projectcode`.
- [ ] BSO No is restored from BC `no`.
- [ ] Project name is restored from BC `projectName || projectcode || no`.
- [ ] Site Address, Postal Code, and Ship-to Contact are restored from BC ship-to fields.
- [ ] Local BSO copy header fields are restored from BC.
- [ ] Local BSO copy line fields are restored from BC.
- [ ] Selected-BSO consistency checks return 0 critical mismatch rows.

## TC-11 Optional SO Sanity

Steps:

- [ ] Login as a user who can create orders for the Project.
- [ ] Start Create Order for the imported/synced Project.
- [ ] Open product selection.
- [ ] Select an active allowed product generated from BSO line mapping.
- [ ] Submit order through the normal create flow.

Expected:

- [ ] Create Order does not ask user to choose BSO header.
- [ ] Create Order does not ask user to choose BSO line manually.
- [ ] Product options come from active Project allowed products.
- [ ] Products without active Project-BSO line mapping are not selectable.
- [ ] Order create succeeds with normal order behavior.
- [ ] SO staging push/log detail is not validated here.

## TC-12 Regression Checks

Steps:

- [ ] Open an existing local/legacy Project without `externalKey`, if available.
- [ ] Open Overview.
- [ ] Open Allowed Products.
- [ ] Try manual add/remove according to permission.

Expected:

- [ ] Overview loads without BSO-specific section.
- [ ] Manual allowed-product add/remove remains available according to permission.
- [ ] Self-collection remains editable according to permission.
- [ ] No runtime error occurs from missing `bsoLineSummary`.

## Completion Checklist

- [ ] Project import happy path passed.
- [ ] Project full sync passed.
- [ ] Project list/detail cleanup passed.
- [ ] Project edit local fields passed.
- [ ] Allowed Product summary passed.
- [ ] Manual add/remove lock passed.
- [ ] Self-collection passed.
- [ ] Unmapped-line behavior matched current env flag.
- [ ] Optional SO sanity passed or intentionally skipped.
- [ ] Evidence captured as screenshots/log notes if needed.

## Related Smoke Tests

- Customer sync: `docs/navision/testing/customer/customer-bc-sync-fe-smoke-test.md`
- Product sync: `docs/navision/testing/product-master/product-master-bc-sync-fe-smoke-test.md`
- SO staging: `docs/navision/features/so-staging.md`
- Log Center: `docs/navision/testing/log-center/bc-integration-log-center-fe-smoke-test.md`
