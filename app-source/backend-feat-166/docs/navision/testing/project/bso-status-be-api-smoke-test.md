# BSO Status BE/API Smoke Test

Last updated: 2026-08-25

Step-by-step smoke checklist for BSO status backend/API behavior. Run in local/UAT-safe data only.

Rule while executing:
- If any test case finds an issue, stop.
- Record endpoint, payload summary, expected result, and actual result.
- Discuss/fix first, then continue from the next unchecked test case.
- Do not run sync all, bulk import, or successful BC SO staging confirm without explicit approval.

## Test Data

- Base URL: local backend URL used by tester, for example `http://localhost:<port>`.
- Admin account: `admin@gmail.com` / Admin User / ACTIVE / INTERNAL.
- Customer account: `t2@gmail.com` / t2 / ACTIVE / Customer Approver.
- Customer with In Progress and Completed Projects: `b2c41ddc-b479-4749-8157-9f575f195b2a` / `C-00224` / Woh Hup (Pte) Ltd.
- In Progress Project ID: `0b21aa98-0446-49ee-88fd-11e3ffe2f743`.
- In Progress Project Code: `W004/34` / J'DEN CONDO AT 2 JURONG EAST CENTRAL 1.
- In Progress BSO No: `BSO-JGMPL25-00006`.
- Completed Project ID: `57e990f6-f614-428e-b0c6-48bec0fe5230`.
- Completed Project Code: `W004/25` / SCIENCE PARK PLOT 3.
- Completed BSO No: `BSO-JGMPL21-00108`.
- Product/allowed product sample for In Progress order: ProductMaster `4854e7b4-67d0-4e00-962e-f08626cf923c`, code `PX0754008600XXXXN00`, length `2700`, BSO line `40000`, BC item `PC07540086002700N00`.
- Product sample for Completed guard payload: ProductMaster `e03aa524-636e-447b-a34f-511c20285b5e`, code `PX1500000600XXXXN00`, length `3000`, BSO line `10000`, BC item `PS15000006003000N00`.
- Active truck sample: `019ff196-3664-7779-a241-d1bea95ce7e7` / STANDARD.
- Existing In Progress Order ID: `2` / `W004/34/2026/08/000001` / `order_confirmed`.
- Existing In Progress Order ID: `3` / `W004/34/2026/08/000002` / `order_sent`.
- Smoke-created In Progress Order ID: `16` / `W004/34/2026/08/000003` / `order_sent`.
- Existing Completed guard fixture Order ID: `13` / Project `A016/02` / `A016/02/2026/08/000001` / `order_sent`; this is separate from the Woh Hup sample Project `W004/25`.
- Existing Replacement Claim ID: not found yet; create/setup only when a test case needs it.

BC/local sync snapshot:
- `W004/25` local Project `bsoStatus=COMPLETED`, BC BSO raw `bsoStatus=Completed`, BC header `status=Open`.
- `W004/34` local Project `bsoStatus=IN_PROGRESS`, BC BSO raw `bsoStatus=In Progress`, BC header `status=Open`.

## Preconditions

- [x] Backend server is running.
- [x] Local DB is migrated.
- [x] FE SDK/API docs generated if this follows contract changes.
- [x] Worker does not need to be running unless explicitly testing async BC staging/retry.
- [x] Project/BSO sync all has already been completed, or user has confirmed current DB data is enough.
- [x] Use local/UAT/dummy data only.

Route note:
- Local backend routes use the `/v1` prefix.
- The project dropdown route is singular: `/v1/dropdown/projects`.
- The dropdown customer query key is `CustomerId`.

## TC-00 Data Discovery

Steps:
- [x] Read DB config from `akses.env`.
- [x] Find one customer with both In Progress and Completed Projects.
- [x] Find one In Progress Project sample.
- [x] Find one Completed Project sample.
- [x] Find customer account assigned to both projects, or prepare assignment/test account plan.
- [x] Find allowed products for the In Progress Project.
- [x] Find existing orders/claims that can be reused, or mark create/setup needed.

Expected:
- [x] Test data is identified.
- [x] No production/real unsafe write target is selected.
- [x] Any required DB setup is listed before execution.

Notes:
- Discovery completed for Woh Hup. Existing orders are available; no replacement claim was found and no DB setup was required for TC-01 to TC-06.

## TC-01 Project List API

Endpoints:
- `GET /v1/projects`
- `GET /v1/projects?bsoStatus=IN_PROGRESS`
- `GET /v1/projects?bsoStatus=COMPLETED`

Steps:
- [x] Login as admin.
- [x] Call project list without `bsoStatus`.
- [x] Call project list with `bsoStatus=IN_PROGRESS`.
- [x] Call project list with `bsoStatus=COMPLETED`.

Expected:
- [x] Without `bsoStatus`, BE does not apply global In Progress default.
- [x] In Progress filter returns only In Progress Projects.
- [x] Completed filter returns only Completed Projects.
- [x] Project records include `bsoStatus`.

Notes:
- Local smoke passed: all requests returned HTTP 200; the unfiltered response contained both statuses.

## TC-02 Project Detail API

Endpoints:
- `GET /v1/projects/:id`

Steps:
- [x] Call detail for In Progress Project.
- [x] Call detail for Completed Project.

Expected:
- [x] Detail response includes `bsoStatus`.
- [x] Detail response includes `bcBlanketOrderNo`.
- [x] Completed Project remains readable.

Notes:
- Both project details returned HTTP 200 with the expected canonical status and BSO number.

## TC-03 Customer Detail API

Endpoints:
- `GET /v1/customer/:id`

Steps:
- [x] Call customer detail for customer with mixed Project statuses.

Expected:
- [x] Response includes nested `Projects[]`.
- [x] Nested `Projects[]` include `bsoStatus`.
- [x] Customer detail remains readable.

Notes:
- Woh Hup response returned HTTP 200 with 32 Projects and both BSO statuses.

## TC-04 Project Dropdown API

Endpoints:
- `GET /v1/dropdown/projects?CustomerId=:customerId`
- `GET /v1/dropdown/projects?CustomerId=:customerId&bsoStatus=IN_PROGRESS`
- `GET /v1/dropdown/projects?CustomerId=:customerId&bsoStatus=COMPLETED`

Steps:
- [x] Call dropdown without `bsoStatus`.
- [x] Call dropdown with `bsoStatus=IN_PROGRESS`.
- [x] Call dropdown with `bsoStatus=COMPLETED`.

Expected:
- [x] Without `bsoStatus`, dropdown can return active Projects across BSO statuses.
- [x] In Progress filter returns only In Progress Projects.
- [x] Completed filter returns only Completed Projects.
- [x] Dropdown items include `bsoStatus`.

Notes:
- All requests returned HTTP 200 and filters returned only the requested canonical status.

## TC-05 Auth Profile And Project Context

Endpoints:
- `POST /v1/auth/login`
- `GET /v1/profile`
- `POST /v1/auth/set-context`

Steps:
- [x] Login as customer user.
- [x] Call profile.
- [x] Set context to In Progress Project.
- [x] Call profile again.
- [x] Set context to Completed Project.
- [x] Call profile again.

Expected:
- [x] Login/profile include `projects[].bsoStatus`.
- [x] Profile includes `activeProject.bsoStatus`.
- [x] Setting In Progress context succeeds.
- [x] Setting Completed context succeeds for history/audit.
- [x] Completed context is not blocked at context-selection level.

Notes:
- Customer login/profile/context requests returned HTTP 200. The local `akses.env` email typo was corrected in-memory to the actual account email; no file was changed.

## TC-06 Order List And Detail Read

Endpoints:
- `GET /v1/orders`
- `GET /v1/orders/:id`
- `GET /v1/orders/:orderId/replacement-claims`

Steps:
- [x] Call order list as admin or customer.
- [x] Call order detail for a sample order if available.
- [x] Call order replacement-claims by order if sample order is available.

Expected:
- [x] Order Project payload includes `bsoStatus`.
- [x] Permission flags reflect completed Project where sample data exists.
- [x] Read endpoints remain accessible for Completed Project history.

Notes:
- Order list/detail and replacement-claims read requests returned HTTP 200. Completed order `13` appeared with `bsoStatus=COMPLETED`, `canEdit=false`, and `canAllowCustomerEdit=false`.

## TC-07 Create Order Guard

Endpoints:
- `POST /v1/orders`

Steps:
- [x] Try create order for Completed Project.
- [x] Try create order for In Progress Project if valid local payload/data is available.

Expected:
- [x] Completed Project create order is rejected.
- [x] Reject response has clear error message/code.
- [x] In Progress Project create order succeeds when payload and allowed products are valid.

Notes:
- Completed create returned HTTP 400 with `PROJECT_BSO_COMPLETED`; DB verification found no completed marker row. In Progress create returned HTTP 201 and created local order `16` with `bsoStatus=IN_PROGRESS`, `bcBlanketOrderNo=BSO-JGMPL25-00006`, and status `order_sent`.

## TC-08 Update Order Guard

Endpoints:
- `PUT /v1/orders/:id`
- `PATCH /v1/orders/:id/shipping-address`

Steps:
- [x] Prepare or find editable order under Completed Project.
- [x] Try update order under Completed Project.
- [x] Try update shipping address under Completed Project if endpoint is in scope for sample status.
- [x] Try update shipping address under In Progress Project with the customer account.
- [ ] Try update order under In Progress Project if valid local payload/data is available.

Expected:
- [x] Completed Project order update is rejected.
- [ ] Completed Project shipping-address update follows agreed guard behavior.
- [x] In Progress Project shipping-address update succeeds when the customer has the required permission and project context.
- [ ] In Progress Project order update succeeds when payload/status are valid.

Notes:
- Completed full update returned HTTP 400 with `PROJECT_BSO_COMPLETED`.
- Customer `t2@gmail.com` has `order.order.update_shipping`; PATCH shipping for In Progress order `16` returned HTTP 200 using the existing address values, so no business data value changed.
- Customer t2 has no visible order in Completed Project `W004/25`. PATCH against order `13` returned HTTP 400 `Access denied` because the order is outside the customer's project scope; this does not validate the Completed BSO guard.
- The earlier admin PATCH attempt returned HTTP 403 `InsufficientPermission` in route middleware before the BSO guard/controller. A valid Completed Project order belonging to t2 is still needed to complete the negative shipping-address case.

## TC-09 Allow Customer Edit Guard

Endpoints:
- `POST /v1/orders/:id/allow-customer-edit`

Steps:
- [x] Prepare or find confirmed order under Completed Project.
- [x] Try allow customer edit.
- [x] Prepare or find confirmed order under In Progress Project if needed.

Expected:
- [x] Completed Project allow-customer-edit is rejected.
- [x] In Progress Project allow-customer-edit follows existing business rules.

Notes:
- Completed fixture was order `13` in Project `A016/02`. Its status was temporarily set to `order_confirmed` in the local DB for this guard test, then restored to `order_sent`.
- Admin allow-customer-edit returned HTTP 400 with `PROJECT_BSO_COMPLETED` and `bsoStatus=COMPLETED`.
- In Progress order `2` returned HTTP 200 with `isCustomerEditAllowed=true`; the local flag and account marker were restored to their original values after the smoke test.

## TC-10 Customer/Admin Approval Guard

Endpoints:
- `POST /v1/orders/:orderId/customer-approval`
- `POST /v1/orders/:orderId/approval`
- `POST /v1/orders/:orderId/admin-approval`

Steps:
- [x] Prepare or find order under Completed Project at required approval status.
- [x] Try customer approval endpoint with an In Progress Project fixture.
- [x] Try unified approval endpoint with the Completed Project negative case.
- [x] Try admin approval endpoint with completed Project negative case.

Expected:
- [x] Completed Project approval action is rejected where BSO guard applies.
- [x] In Progress customer approval follows the existing approval flow.
- [x] Admin approval/confirm checks local BSO status before external BC staging.
- [x] No BC SO staging is queued for Completed Project.

Notes:
- Admin approval `POST /v1/orders/13/admin-approval` with `action=approve` returned HTTP 400 `PROJECT_BSO_COMPLETED`.
- Unified approval `POST /v1/orders/13/approval` with `action=approve` returned the same guard response.
- Customer approval `POST /v1/orders/2/customer-approval` with `action=approve` returned HTTP 200 and temporarily moved the order to `order_sent`; order `2` was restored to `order_confirmed` afterward.
- Completed order `13` had no new `SO_STAGING` outbox row; count remained `0` before and after the negative approval calls.

## TC-11 BC SO Staging Status/Retry

Endpoints:
- `GET /v1/orders/:orderId/bc-so-staging/status`
- `POST /v1/orders/:orderId/bc-so-staging/retry`

Steps:
- [x] Use only an order with known/safe BC staging state.
- [x] Call staging status.
- [x] Skip retry because it was excluded from this smoke batch.

Expected:
- [x] Status endpoint returns lightweight polling data.
- [x] Retry endpoint is not called because it is out of scope for this batch.
- [ ] If retry is approved, behavior follows existing retry rules.

Notes:
- `GET /v1/orders/16/bc-so-staging/status` returned HTTP 200 with `bcSoStagingStatus=null`, `isProcessing=false`, and no BC document number.
- Retry endpoint was intentionally not called.

## TC-12 Replacement Claim Create Guard

Endpoints:
- `POST /v1/replacement-claims`

Steps:
- [x] Prepare a confirmed order fixture under Completed Project.
- [x] Try create replacement claim for the Completed Project fixture.
- [x] Create a replacement claim for the In Progress Project fixture.

Expected:
- [x] Completed Project replacement claim create is rejected.
- [x] In Progress Project replacement claim create follows existing business rules.

Notes:
- Completed guard used order `13` with a temporary local Project/status fixture. The request returned HTTP 400 with `PROJECT_BSO_COMPLETED`; the order was restored and no claim row was created.
- In Progress create returned HTTP 201 and created claim `01a0389d-638f-74a9-9332-0decb1a5dfb4` with status `SUBMITTED` for order `2`.

## TC-13 Replacement Claim Read/Approval

Endpoints:
- `GET /v1/replacement-claims`
- `GET /v1/replacement-claims/:replacementClaimId`
- `POST /v1/replacement-claims/:replacementClaimId/approval`

Steps:
- [x] Call replacement claim list if data exists.
- [x] Call replacement claim detail if data exists.
- [x] Reject the smoke-test claim with Admin.

Expected:
- [x] Read endpoints remain accessible.
- [x] Approval behavior remains existing business rules unless BSO guard explicitly applies.
- [x] No unexpected BSO status regression on replacement claim read/approval.

Notes:
- Customer list/detail returned HTTP 200 for claim `01a0389d-638f-74a9-9332-0decb1a5dfb4`. Admin detail returned HTTP 200 with review permissions, and reject returned HTTP 200. Final claim status is `REJECTED` with the smoke-test note.

## TC-14 BC Project Search

Endpoints:
- `GET /v1/bc/projects/search`

Steps:
- [x] Search In Progress BSO/Project sample.
- [x] Search Completed BSO/Project sample.

Expected:
- [x] Search response includes `bsoStatus`.
- [x] In Progress sample returns `IN_PROGRESS`.
- [x] Completed sample returns `COMPLETED`.

Notes:
- `GET /v1/bc/projects/search` found both BSO samples with HTTP 200, `hasMore=false`, and correct local import markers.

## TC-15 BC Project Import

Endpoints:
- `POST /v1/bc/projects/import`

Steps:
- [x] Run only with safe local/UAT BSO numbers.
- [x] Import the existing Completed BSO.
- [x] Import the existing In Progress BSO.

Expected:
- [x] Existing Completed BSO does not create a duplicate Project.
- [x] Existing Project may update status.
- [x] Import summary and integration-run logging reflect the selected BSO results.

Notes:
- The first multi-BSO attempt exposed a JSON-array active-run filter error. After the fix, the same request returned HTTP 202 with `runId=75` and `jobId=1`, then completed successfully.
- Final summary: selected `2`, found `2`, imported `2`, created `0`, updated `2`, missing `0`, conflicted `0`, and `lineRowsFetched=63`.
- DB verification confirmed run `75` is `SUCCESS`; `W004/25` remains `COMPLETED` and `W004/34` remains `IN_PROGRESS`. No BC write was performed.

## Optional TC-16 Admin Confirm Success Flow

Endpoints:
- `POST /v1/orders/:orderId/admin-approval`
- `GET /v1/orders/:orderId/bc-so-staging/status`

Run only after explicit approval because successful confirm can trigger BC status check and SO staging flow.

Steps:
- [x] Prepare valid In Progress order.
- [x] Confirm user approval to run success flow.
- [x] Call admin approval confirm.
- [x] Check BC SO staging status after the approval response.

Expected:
- [x] In Progress confirm passes BSO status guard.
- [x] Existing BSO availability checks still run.
- [ ] SO staging flow behaves as expected.

Notes:
- Admin approval for In Progress order `16` reached the realtime BC status and quantity checks. The request returned HTTP 400 with `ORDER_BSO_QUANTITY_INSUFFICIENT` because the requested `1.62 m²` had BC availability `0`.
- No outbox/SO staging row was created; staging status remained `null` and the order remained `order_sent`. The successful staging path still needs a fixture with sufficient current BC quantity.
