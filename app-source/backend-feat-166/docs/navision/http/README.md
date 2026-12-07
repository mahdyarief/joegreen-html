# BC/Navision HTTP Smoke Tests

This folder contains VS Code REST Client files for Business Central UAT/Trail endpoint checks.

Environment routing and OAuth values are read from `.env`. Business smoke values such as customer numbers, BSO numbers, entry numbers, document numbers, and request payload examples remain hardcoded inside `.http` files so each scenario is easy to review before running.

## Setup

1. Copy `.env.example` to `.env`.
2. Fill `BC_CLIENT_ID` and `BC_CLIENT_SECRET`.
3. Verify tenant, environment, and company IDs in `.env`.
4. Open a `.http` file in VS Code.
5. Run `Get OAuth token` before running the other requests.

## Company Routing

| Purpose | Company | Env key |
|---|---|---|
| Customer, Item, Item UOM, BSO, SO staging | JOE Green Marketing Pte Ltd | `BC_SALES_COMPANY_ID` |
| Production Order, Resource, Production Entry | JOE Green Precast Sdn Bhd | `BC_PRODUCTION_COMPANY_ID` |

## Files

| File | Purpose |
|---|---|
| `bc-auth.http` | OAuth, company, service root, custom API metadata, and ODataV4 action metadata sanity checks. |
| `bc-customer.http` | Customer GET smoke checks. |
| `bc-item.http` | Item and Item UOM GET/search smoke checks, including cross-company Item/UOM comparison. |
| `bc-location.http` | Location GET smoke checks. |
| `bc-resource.http` | Resource GET smoke checks. |
| `bc-bso.http` | BSO GET and BSO line availability smoke checks. |
| `bc-so-end-to-end.http` | Full SO smoke: availability, staging, process, SO readback, and duplicate `customerPoNo` checks. |
| `bc-so-serial-blocking-test.http` | SO staging edge-case checks for serial processing, old pending rows, partial success, carry-over, and qty failure behavior. |
| `bc-production-order.http` | Released Production Order GET smoke checks. |
| `bc-create-production-order.http` | Create Production Order staging/readback smoke checks for Generate QR. |
| `bc-production-entry.http` | Production Entry write/post smoke checks. |
| `bc-case-sensitivity-smoke.http` | Case-sensitivity checks for BC filters. |

## Usage Rules

- GET requests are safe for normal smoke testing.
- POST requests are UAT-only and can create BC staging rows, SOs, or production entries.
- Review the payload before running any POST request.
- Before rerunning successful write requests, change hardcoded unique values:
  - SO: `entryNo`, `externalDocumentNo`, `customerPoNo`.
- Create Production Order: source/date/quantity should be reviewed; trigger function may process pending staging rows.
- Production Entry: use a new `documentNo` and an unused positive `entryNo` for every new staging row.
- Do not paste access tokens or secrets into docs.

## SO Rules

- Check BSO line availability with `JGPIntegrationMgt_fnGetBSOLineLineAvailability` before staging.
- `entryNo` is mandatory and unique even though metadata marks it nullable.
- `customerPoNo` is optional, but globally unique when provided.
- `customerPoNo` appears in SO smoke/negative tests only; E-Ordering MVP runtime does not send it.
- `dueDate` is omitted in the current smoke files because BC accepts it as optional.
- `CreateSOFromStaging` accepts `{}` and returns HTTP 200 with a string `value`.
- The string `value` can be either a Sales Order No or an error message.
- Do not mix different customers/orders before one `CreateSOFromStaging` call.
- `SO-...` response is not enough to mark success. Read back all expected `entryNo` rows and actual Sales Order lines.
- See `../metadata/bc-so-staging-runtime-findings.md` before changing SO retry/recovery behavior.

## Production Entry Rules

- Production Entry uses the Precast MY company.
- `documentNo` max length is 20.
- E-Ordering must allocate and send a positive unique `entryNo`; metadata nullability does not make it optional at runtime.
- When the create response includes `entryNo`, it must match the requested value.
- `JGPIntegrationMgt_PostProductionEntry` must be called with the same requested `entryNo`.

## Create Production Order Rules

- Create Production Order uses the Precast MY company.
- Endpoint: `actJGPProdOrderEntries`.
- Trigger function: `JGPIntegrationMgt_fnCreateReleasedProdOrderFromStaging`.
- This flow is for Generate QR / pre-production, not Stock In.
- `sourceType` is `Item` for E-Ordering.
- `locationCode` comes from `BC_CREATE_PROD_ORDER_LOCATION_CODE`; default is `MAIN`, UAT demo may override to `WHFG`.
- `dueDate` comes from Generate QR input.
- E-Ordering sends PCS bundle quantities to backend; backend converts to BC base UOM before worker push.
- Keep base UOM payload rather than PC until BC clarifies PC UOM behavior.
- Trigger response is informational. E-Ordering success is determined by readback of `actJGPProdOrderEntries` by `entryNo`.

## Related Metadata

For field names, types, nullable flags, max lengths, and known BC behavior, see:

`../metadata/bc-metadata-findings.md`

Use custom API `$metadata` for entity sets/fields. Use ODataV4 `$metadata` for trigger/action contracts such as `JGPIntegrationMgt_CreateSOFromStaging`, `JGPIntegrationMgt_PostProductionEntry`, and `JGPIntegrationMgt_fnCreateReleasedProdOrderFromStaging`.
