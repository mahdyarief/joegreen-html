# Stock Movement Undo

## Read First

FE maintenance reference for `/inventories/stock-management/:id`, where `id` is the Item ID. This document describes the current source; it is not deployment or runtime sign-off.

- For a UI-only change, read the file map and relevant UI section below, then the named component.
- For eligibility, permission, stock/BC rules or endpoint changes, read the permanent BE rules/contract first. FE displays eligibility; it does not implement the stock decision engine.
- For execution steps and evidence, use the [QA checklist](../../testing/stock_movement/stock-movement-undo-browser-test.md). Do not copy test results or implementation history into this guide.

QA owns browser/Debug and real API verification; main/developer provides the safe environment and owns compiler/service commands. FE source/documentation can be handed off with explicitly Pending checks; handoff is not QA or release acceptance.

## File Map

Route base: `app/routes/_dashboard.inventories.stock-management.$id/`. Paths below are relative to that directory unless stated otherwise.

| File | Responsibility |
| --- | --- |
| `route.tsx` | Read-permission guard; real Item name/code/current stock header |
| `stock-management-detail.tsx` | History query/table, relations, Undo visibility, existing BC retry, modal selection and debug wiring |
| `stock-management-detail-filter.tsx` | Search/date controls |
| `hooks/useStockMovementDetailSearchParams.tsx` | URL filters, bounded pagination, filter changes reset page |
| `stock-movement-undo-modal.tsx` | Fresh preview, form, submit lock, error states, scoped invalidation and committed feedback |
| `stock-movement-undo-constants.ts` | Five reason labels typed against the request body |
| `stock-movement-undo-modal.module.css` | Scoped radio-button layout/selected style |
| `bc-production-entry-constants.ts` | Existing BC status/retry copy and colors |
| `debug/stock-movement-debug.ts` | Env gate, scenario definitions, dummy data/session and preview/submit adapter |
| `debug/stock-movement-debug-controls.tsx` | Debug toggle and scenario dropdown above the table |
| `app/queries/stock-movement.ts` (repo root) | Generated SDK calls, query keys, request-derived `UndoStockMovementBody` |
| `app/sdk/api/stock-movement-api.ts`, `app/sdk/model/` (repo root) | Generated contract; regenerate from BE Swagger, never patch generated types manually |

## Invariants And Ownership

- Undo covers a complete normal BATCH IN or OUT, not partial quantities, REPACKING, compensation or replacement reversal. A new inverse movement is created; the original ledger record remains.
- Numeric movement ID is API identity; permanent `MOV-YYMM-00001` code is display/audit identity. Legacy null code displays `-`; no FE backfill control exists.
- Route access uses `inventory.stock_movement.read`. Preview/submit require `inventory.stock_movement.undo` on BE. List action metadata includes actor eligibility; do not replace it with local role/status heuristics.
- BE validates current stock, original bundle details/statuses and BC evidence again during submission. A preview is not a reservation, and an Item balance alone is not sufficient.
- Undo IN subtracts stock and returns bundles to QR_GENERATED; Undo OUT adds stock and returns bundles to IN_STOCK. Compensation quantities use current stock, not the original historical balance.
- BC eligibility is conservative and BE-owned. FAILED/retry-scheduled/attempted/in-progress/synced work is not made safe by an empty BC identifier or a disabled flag. A never-attempted eligible target outbox can be cancelled atomically; FE does not delete jobs/outboxes.
- Compensation creates no BC sync. Never promise BC delivery or suggest Adjustment as a generic fix for blocked Undo.

## FE Contract Surface

Responses use `{ message, data }`; query helpers unwrap `data` and reject missing preview/submit results. IDs in paths stay numeric. Read full schemas/blocker enums from BE and generated SDK rather than expanding duplicate DTOs here.

| Request | FE consumes/sends |
| --- | --- |
| GET `/v1/stock-movements` | Paged `records`/`count`; existing fields plus `movementCode`, `undoOf`, `undoneBy`, `undoReasonCode`, `undoNote`, `actions.undo` |
| GET `/v1/stock-movements/:stockMovementId/undo-preview` | No body. `movement` original summary, `undo` inverse qty/current-before/projected-after, `eligibility` result |
| POST `/v1/stock-movements/:stockMovementId/undo` | Only `{ reasonCode, note }`. HTTP 201 returns committed `movement` and original `undoOf`; already undone is 409 |
| POST `/v1/stock-movements/:stockMovementId/bc-production-entry/retry` | Existing BC retry; no change to Undo API identity or payload |

`actions.undo = { canPreview, blockedReasonCode, blockedReasonMessage }` is preliminary list metadata. `eligibility = { canUndo, blockedReasonCode, blockedReasonMessage }` is the full preview decision. Both objects are nested; do not reintroduce flat permission flags. A business-blocked preview is HTTP 200, not necessarily a transport error. Preview/submission permission denial remains an HTTP error.

Reasons: WRONG_ITEM_SCANNED, WRONG_QUANTITY, DUPLICATE_ENTRY, DELIVERY_CANCELLED, OTHER. Reason is required. Note is optional for every reason, trimmed/empty-to-null, max 255 characters. No reason-options request. Never send qty, bundles, actor, code, reference, statuses or projected stock as mutation inputs.

## History And Filtering

- Show green outlined Undo only when `actions.undo.canPreview === true`; missing action metadata fails closed. Missing ID disables the action. For blocked rows, show the info icon/tooltip when BE supplies code and message; otherwise `-` if no other action applies.
- Existing BC Retry remains shown for FAILED status; BE is responsible for rejecting unsafe retries. Debug disables this action.
- TYPE contains IN/OUT badge, plain-text `UNDO of` or `Undone by` relation, and truncated reason/note with full tooltip. Related null code falls back to `#<id>`; relation text is not navigation.
- Compensation cells use `#FFFAF2` when `undoOf` is non-null. Do not highlight an original solely because it has `undoneBy`. No API color/status field is needed.
- BC ERROR is red, configured column width 200px, wraps up to five lines then truncates, with full tooltip. Existing real batch/adjustment reference links remain navigation.
- List is server-paged; FE sends Item ID, page/pageSize, optional search/createdAt and browser IANA timezone. URL defaults: page 1, pageSize 10, max pageSize 100. Filter change resets page; pagination preserves filters. Real search behavior belongs to BE, not the dummy search helper.
- Date/time rendering is browser-local. Header stock is owned by `queries.stockManagement.detail(itemId)`, not a duplicated history balance.

## Modal State And Failure Handling

1. Opening mounts a movement-keyed modal with fresh preview: staleTime/gcTime 0, refetch on mount, no focus refetch or automatic preview retry. The real query forwards AbortSignal.
2. Verify preview movement ID and Item ID match the selected target. Loading/error/mismatch cannot submit.
3. Eligible idle: neutral feedback, no reason selected, submit disabled. Selecting reason enables submit only if preview allows it and no fetch/error/submission is active. Negative projected stock stays signed/red; blocked eligibility disables reason/note/submit immediately.
4. A synchronous ref lock covers rapid clicks during form validation and mutation. Submit has `retry: false`. During submit, block dismissal and refresh. Opening again after dismissal resets form/errors.
5. Success uses actual POST compensation code and stock values, not old preview quantities. Notify and close immediately; do not wait for subsequent GETs.
6. Submit error, including 409/500/network uncertainty: keep modal and inputs, show error, stop loading, block another submit until explicit Refresh Preview. Refresh is GET-only; a still-blocked/error result cannot submit. An uncertain response does not prove no commit occurred.

Error response body is treated as unknown. Only nonblank string message/code values render; null/arrays/HTML/malformed fields use `Unable to complete this request.` and omit invalid code. Do not render raw payloads or assume Axios always returns JSON.

UI reuses themed Ant Modal/typography/status badges. The scoped Form class reset avoids the global floating-label layout on radio choices. Do not set radio-wrapper `font-size: inherit`: Ant Radio.Group defaults to font-size 0 and can hide labels. Keep body scrolling and wrapping controls/footer for narrow/short viewports.

## Cache And Query Constraints

Undo mutation sets `meta.invalidates: []` to opt out of provider-wide default invalidation. Preserve this when changing callbacks.

On real success, launch background scoped invalidations using `void Promise.allSettled`:

- Stock movement list prefix; stock management list prefix; current Item detail key.
- QR bundle prefix; QR batch list prefix; referenced batch detail for BATCH targets.
- Stock Report prefix (summary, batches and report-specific config); keep this inside the real-success, non-debug branch.
- BC integration log list/detail/summary prefixes.

On real submit error/uncertainty, invalidate history and current Item detail only. Do not automatically POST again. Inactive queries become stale under the existing query configuration; do not eagerly fetch unrelated pages or add per-row eligibility/preview requests, polling or client-side full-history scans.

Real preview query key comes from `queries.stockMovement.undoPreview(id)`. Debug uses its own key namespace. The modal's live query callback restores the exact live tuple when forwarding context; avoid conditional object spreads that make key-factory callback types incompatible with the debug key.

## Debug Boundary

`VITE_STOCK_MOVEMENT_UNDO_DEBUG_ENABLED === "true"` reveals controls; runtime toggle starts OFF. Checked-in local/development env templates enable the controls, staging/production and `.env.example` disable them. Vite env changes require the normal environment build/restart workflow; the flag is not authorization and contains no secret.

- Scenario picker is above the table, not inside the modal. Same table/modal UI is used; dummy preview/submit are injected through `StockMovementDebugAdapter`.
- Active Debug disables real history fetching and uses filtered/paged local rows. Dummy reference links and real BC retry are disabled. Existing page/header/auth requests may still run; header stock stays real.
- Simulated submit changes in-memory history only, not DB/BC or real cache invalidation. Preview keys are `stockMovementDebug + Item + scenario + revision + movementId`; no shared real-preview cache writes.
- Close the modal before switching scenarios; controls are disabled while it is open or real retry is pending. Toggle/scenario reset clears dummy history and preview counters. Session is scoped to the Item.
- Stateful refresh-blocked scenario allows the first preview, blocks subsequent previews until reset. Other scenarios and QA steps are maintained only in the [test checklist](../../testing/stock_movement/stock-movement-undo-browser-test.md) and `DEBUG_SCENARIOS`.
- To remove debug: remove table imports/hook/controls/data selection/link-retry guards, modal adapter prop/query-mutation branches/invalidation guards, then `debug/` and env flags. Preserve the live query/submit behavior and rerun real-path checks. This is isolated code, not a generic mock framework.

## Change And BE Sync Checklist

| Change | Update together |
| --- | --- |
| Layout/copy | Named FE component/style + relevant Debug/QA expected result; preserve BE-owned eligibility |
| Reason/DTO/action/blocker changes | BE contract/Swagger first, regenerate SDK, adjust FE query/types/constants/UI and dummy adapter; update both permanent feature docs |
| Stock/BC/permission rules | BE business rules/runtime/tests first; FE remains a consumer; align dummy messages and QA cases |
| New affected view/cache | Query ownership and scoped invalidation + integration QA coverage |
| Debug behavior/env | `debug/`, env templates, this boundary and Debug QA section; never point dummy submits at live API |

For BE handoff, send this guide and the QA checklist paths plus actual verification evidence. Reconcile ownership/contract/guard/cache changes against the permanent BE documents below; FE documentation alone is not proof of BE synchronization. Do not duplicate the full BE schema, SQL/locking design, blocker catalog, screenshot set or test results here.

Temporary plan/handoff deletion must wait until durable rules, contract, verification gaps and remaining actions are retained in the permanent docs and QA evidence. This guide does not depend on either temporary document; deleting them does not require changing FE runtime.

## Permanent BE References

Separate backend repository: `backend-166-crt-integration-mapping`. References
below are repository-relative identifiers, not links to a sibling checkout.

- BE maintenance guide: `docs/stock_movement/undo.md` in that backend repository.
  Read the relevant section and follow its task-specific source map, not the entire BE repo.
- For eligibility/bundle/BC changes, use its Business Invariants and BC Eligibility And Retry Safety sections. For API changes, use HTTP Contract Summary and the linked generated OpenAPI for complete schemas. Numbering, schema and transactions have separate sections for cross-stack changes.

This is a cross-repo source reference, not a copy. BE verification and retained fixture IDs are linked from the guide; UI/cache/debug and QA results stay in FE documentation. Do not infer deployment readiness from source readiness.

Use a cross-repository hyperlink only after the canonical GitLab project URL/ref
is confirmed. Do not publish local drive paths, worktree paths or relative links
that assume a particular checkout layout.
