# T2610906 - Flexible Panel Length Verification

Status: Owner reported FE typecheck and build passed on 2026-10-18. Browser/API verification remains pending. No checkbox below is passed by source review alone.

Follow-up: the pending-confirm modal dismissal guard was adjusted after that compiler report. The earlier pass is retained as historical evidence; typecheck/build verification of this follow-up is pending.

## Prerequisites

- Owner starts the FE/API servers and supplies an authorized test environment. Record FE/API URLs, backend revision, test account role, project/order identifiers, and the actual BC environment. Do not record credentials or tokens.
- Agent browser/live API/DB execution requires separate explicit approval and a verified LOCAL target. A LOCAL API can still call remote BC; LOCAL permission does not authorize those calls.
- Real save/confirm scenarios require the corresponding BE length validation and confirm-mapping implementation. SDK generation alone does not implement that behavior.
- Use dummy orders/products and preserve their identifiers for follow-up. Do not edit production data or create fixtures through unapproved DB writes.
- Prepare an eligible panel with known `minLengthMm`, `maxLengthMm`, and `lengthStepMm`, plus a valid in-range length without an active BSO mapping. Include a product with a nonzero step origin (for example min 1050, step 100) or a non-50 step when available.
- Prepare an editable legacy order with a saved length outside the current range/step, an order whose staging history locks BC fields, and an account without edit permission.
- To exercise debug scenarios, the owner enables `VITE_BC_SO_CONFIRM_DEBUG_ENABLED=true` and starts/restarts the FE as needed. Use an internal/admin account permitted to confirm an `order_sent` order that is not already processing. Leave the flag disabled in production.
- Record Network activity before clicking Confirm so pre-existing/background requests are not confused with confirmation-triggered polling.

## Owner Commands

Run once from `D:\Work\Nusantech\JoeGreen\QR\fe` after B2-B3:

```bash
yarn typecheck
yarn build
```

- [x] Both commands succeed. **Owner-reported**, 2026-10-18: `yarn typecheck` and `yarn build` passed in the FE repository. Execution environment/revision and command logs were not supplied; no agent execution is claimed.
- [ ] Rerun both commands once after the pending-confirm dismissal fix; record the updated result separately from the earlier pass.

## Create Order

Use customer Create Order under Projects and the internal Create Order entry with the appropriate permissions. Open the Product step and add an eligible panel.

### C1 - Numeric Rules And Boundaries (High)

1. Inspect the displayed range and step against the selected product response.
2. Enter the minimum, minimum plus one step, and the largest aligned length not exceeding both max and 9999.
3. Enter min minus one, max plus one, an in-range off-step value, 0, a negative number, a fraction, and 10000. Try NEXT for each invalid value.

- [ ] Valid values proceed. Invalid values remain visible with a field error and block NEXT; no create request is sent.
- [ ] Validation uses `(length - min) % step = 0`, not a hardcoded multiple of 50. For min 1050/step 100, 1150 is valid and 1100 is invalid.
- [ ] If max is not aligned, the highest valid value is `min + floor((min(max, 9999) - min) / step) * step`.

### C2 - Typing And Step Controls (High)

1. Clear the length and press NEXT. Then enter incomplete or invalid text (for example `-`, `3050.`, or pasted letters) after first entering a valid length.
2. Navigate BACK and return to Product. Correct the input to a valid value.
3. From blank, click +. At min, try -. At the highest aligned value, try +. From an off-step length, explicitly click + or -.

- [ ] Blank/invalid text blocks NEXT instead of submitting the previous valid number. Draft text survives wizard navigation without rounding/clamping or becoming the literal text `NaN`.
- [ ] + from blank selects min; - is unavailable below min and + is unavailable above the last valid step.
- [ ] Explicit step actions select the adjacent valid product length. Blur alone never changes typed input.

### C3 - Mapping Is Not A Save-Time Whitelist (Critical)

1. Use an eligible product with empty `availableLengths`, or choose a valid product-rule length absent from that array.
2. Add it, complete the wizard, and save once the BE implementation is ready.

- [ ] Empty BSO length options do not disable Add. Valid input can reach Review and save without a line mapping.
- [ ] The save payload contains numeric `lengthMm`; raw `lengthInput` draft text is not sent. No FE BC availability/mapping pre-check request is added.
- [ ] Project/product eligibility and the combined 50-row panel/accessory limit remain effective.

### C4 - Code, Weight, And Truck Regression (High)

1. Change a valid panel length and quantity; inspect the item code and item/total weight.
2. For delivery, exceed truck capacity. For self collection, verify the existing flow still applies.

- [ ] The generated item code reflects the valid length. Panel weight follows dry weight per m2 x width(m) x length(m) x quantity, using existing rounding.
- [ ] Invalid draft text does not display `NaN` weight. Truck validation and fulfillment rules retain their existing behavior.

## Edit Order

Use both internal Order List & Tracking Edit and permitted customer Order History Edit; both use the shared form.

### E1 - Metadata And Changed Length (Critical)

1. Open an editable order and inspect `Items[].ProductMaster` in the detail response.
2. Change a saved panel length; repeat C1-C2, then save a valid length.

- [ ] Min/max/step come from detail metadata, including `lengthStepMm`. No edit-initialization page loop fetches available products solely to populate saved-panel dropdowns. Browsing products still uses the existing query.
- [ ] New/changed lengths follow current product rules. Saving a valid unmapped length does not require choosing a BSO line.

### E2 - Unchanged Legacy Length (Critical)

1. Open a saved order whose product/length identity is no longer valid under current product rules.
2. Leave that length unchanged, complete a permitted edit, and save.
3. Change the length to a different invalid value, then restore the original saved length.

- [ ] The original value is displayed without correction and can be preserved. The new invalid value blocks NEXT; restoring the original saved identity is allowed.
- [ ] Newly typed invalid values do not gain legacy eligibility by navigating BACK/NEXT. Exemption never bypasses positive-integer or 9999 mm limits.
- [ ] Where product length configuration is unavailable, unchanged saved identity still works; new/changed values show a controlled configuration error instead of inventing defaults.

### E3 - Permissions And Staging Locks (Critical)

1. Open an order with `canEditBcRelevantFields=false` under an account still allowed to edit other fields.
2. Try length, +/-, add/remove panel, and quantity controls. Save an allowed non-item edit if the lifecycle permits it.
3. Attempt Edit with an account lacking edit permission.

- [ ] Locked BC fields cannot change; permitted non-item edits preserve original items in the payload. The length exception does not bypass staging history locks.
- [ ] Unauthorized Edit remains unavailable/denied. Customer project scope and internal permissions are unchanged.

## Confirm Modal - Debug UI

Open internal order detail, click CONFIRM, select the named scenario, and click Confirm. Close and reopen between scenarios. Observe Network activity.

### D1 - BSO Mapping Required (Critical)

- [ ] Title is `BSO MAPPING REQUIRED`; the modal stays open. Summary shows 4 items checked, 2 requiring mapping, and 2 displayed rows.
- [ ] The table shows identity/code, description, and length only. Null item code falls back to product code; accessory null length/specification displays a placeholder, not zero or an invented length.
- [ ] Instruction says update/synchronize Item/BSO data and confirm again. It states quantity has not been checked.
- [ ] No requested/available/shortage quantity, fulfilled count, BSO line number, staging ID, or entry number is shown.
- [ ] No approval POST or confirmation-triggered status polling occurs in this debug scenario.

### D2 - BSO Mapping Required (Over 20) (High)

- [ ] Summary shows 28 checked, 24 unmapped, and 20 displayed. Exactly 20 rows and a `Showing 20 of 24` truncation note appear.
- [ ] Long names/codes and the scrollable table remain readable without overlapping at desktop (approximately 1280px) and mobile (approximately 390px) widths.
- [ ] No approval POST or confirmation-triggered status polling occurs.

### D3 - Existing Confirm Regression (High)

1. Select Quantity Shortage, then Quantity Check Failed, closing/reopening each time.
2. Select Success, Failed, and Timeout to exercise the existing processing paths.

- [ ] Shortage still shows requested/available/shortage in PC, its quantity summary and truncation, with no mapping rows or new polling.
- [ ] Quantity Check Failed retains its distinct message and retryable Try Again button, without a shortage/mapping table.
- [ ] Processing starts only for processing-success responses; terminal success refreshes the order and terminal failure/timeout retain existing handling.
- [ ] Reopening after an error clears stale content. With the debug flag disabled, new debug choices are not exposed and Real API remains the normal flow.

### D4 - Pending Confirm Cannot Hide Its Result (Medium)

1. With Real API on an approved safe target, use Network throttling if necessary and submit Confirm. Mapping debug fixtures return synchronously and do not exercise an HTTP pending window.
2. While the approval POST is pending, try Escape and clicking outside; verify the X is unavailable.
3. Let the request return a mapping or shortage error, then close normally. Also verify existing BC processing remains non-dismissible.

- [ ] Pending request/processing keeps the modal open; no pending validation result is silently hidden by dismissal.
- [ ] After a validation error, normal Close/X/Escape/mask dismissal is available again. Mapping/shortage still starts no confirmation polling.

## Real API Integration

Only execute after BE implementation is ready and the owner verifies/approves the actual non-production BC target. Debug results do not prove these checks passed.

### R1 - Save, Mapping Failure, Sync, Confirm (Critical)

1. Save an order with a valid product-rule length missing from active local Project-BSO mapping.
2. Confirm using Real API. Record the HTTP response and order ID.
3. The responsible operator updates BC Item/BSO as needed and synchronizes relevant data (Item before BSO when required).
4. Reopen confirm and retry when mapping exists and available quantity is sufficient.

- [ ] Mapping failure returns HTTP 400/code `ORDER_BSO_LINE_MAPPING_REQUIRED`, correct counts, and up to 20 matching rows. FE shows the mapping table and stays open without confirmation-triggered polling.
- [ ] BE verification confirms the entire order remains unchanged and creates no outbox on mapping failure; UI/Network evidence alone cannot prove DB state.
- [ ] After sync, successful confirm returns processing metadata and FE starts polling. Order stays `order_sent` while processing and becomes `order_confirmed` only after BC success. SO number behavior is unchanged.

### R2 - Mapping Before Quantity (Critical)

1. Prepare an order with one unmapped item and another mapped item with insufficient quantity.
2. Confirm, then resolve/sync all mappings and confirm again while shortage still exists.

- [ ] The first response contains only mapping error rows, with no inferred zero availability or mixed shortage table.
- [ ] The second response can show `ORDER_BSO_QUANTITY_INSUFFICIENT` and PC shortage rows. Either validation failure starts no new confirmation polling and blocks the entire order.

## Evidence And Acceptance

Record each result here as `case/command | evidence label | environment/revision | result | issue/evidence reference`. Include console/network output or screenshots where relevant, without secrets.

- Source review: completed in the FE thread for six implementation files; syntax inspection and scoped whitespace review only. This is not browser, automated-test, build, or typecheck evidence.
- Owner-reported: Swagger/SDK generation completed; generated mapping/length contracts were statically reviewed in the earlier checkpoint. This does not imply FE runtime acceptance.
- Owner-reported, 2026-10-18: FE `yarn typecheck` and `yarn build` passed. Environment/revision and command logs were not supplied.
- Pending: all unchecked browser/API scenarios above; compiler success is not runtime acceptance.
- Pending follow-up: typecheck/build after the pending-confirm dismissal guard adjustment. No agent test/build execution was performed for this fix.
- Executed runtime checks: none by the agent for this task.
- Skipped: none currently. Any deferred case must record priority, reason, residual risk, and acceptance owner. Required critical/high checks remain pending unless actually evidenced.

Final acceptance requires owner/QA results and resolution of blocking findings. Keep failures and missing fixtures explicit; do not check off a scenario merely because its steps are prepared.
