# Yard Configuration

## Scope And Ownership

Yard Configuration is the real Master Data flow for grouping eligible BC
resources into Yard configurations and maintaining lane capacity. It is separate
from the retained local-only prototype and does not create Production Planning,
QR, Stock In/Stock Out, or BC posting records.

The backend repository owns the API contract, persistence, resource-sync
lifecycle, permissions, and worker behavior. This guide records the FE routes,
behavior, source map, and UI verification boundaries.

## Routes And Permissions

| Area | Route or permission |
| --- | --- |
| List | `/master-data/yard-configuration` |
| Create | `/master-data/yard-configuration/add` |
| Detail | `/master-data/yard-configuration/:id` |
| Edit | `/master-data/yard-configuration/:id/edit` |
| Read | `master_data.yard_configuration.read` |
| Create | `master_data.yard_configuration.create` |
| Update | `master_data.yard_configuration.update` |
| Resource Sync | `settings.system_setting.manage` |

Create and Edit submit one configuration with its lane capacities; the FE does
not write individual lanes.

## User Interface Behavior

- List search, status, and pagination are kept in URL parameters.
- Search uses the existing 500 ms debounce and the bounded backend candidate
  search. Create only offers eligible, unconfigured Yards.
- Create and Edit use one initialized lane/version baseline. Background refetch
  does not overwrite a draft or its submitted versions.
- Capacity is entered per lane. The initial-capacity helper fills untouched
  available lanes only; cleared or customized values are preserved.
- Lane tables are compact and non-paginated. Missing lanes are read-only and
  excluded from totals. New/returning lanes require valid capacity before Save.
- The footer shows available lanes, valid-capacity progress, and total Yard
  Capacity from current valid draft inputs. List/Detail use the backend's effective
  capacity over available configured lanes; incomplete capacity is not a complete total.
- Detail and Edit share the lane-status filter and singular/plural lane counter.
  Filtering changes visible rows only; it does not change totals or validation.
- Save and Cancel return to the List route. Detail uses the Yard name as its
  title. Notifications use the existing `Created Successfully` and `Updated
  Successfully` wording pattern.

## Resource Sync And Refresh

The List uses the existing master-data `Sync From BC` presentation. Enqueue
invalidates sync status only. List and candidate queries are invalidated when
observed busy work becomes idle or the last successful publication run ID changes.
An idle transition alone does not prove publication success; a failed attempt
retains the last successful marker and prior published data. Attempt history and
business failure details belong to BC Integration Logs.

List-load errors take precedence over simultaneous sync-status errors. Network
errors use the short refresh instruction; API messages remain available in the
alert description. Candidate lookup errors stay inside the dropdown and expose
Retry without clearing the draft.

## Source Map

| Source | Responsibility |
| --- | --- |
| `app/routes/_dashboard.master-data.yard-configuration._index/` | List, URL state, sync action, permissions |
| `app/routes/_dashboard.master-data.yard-configuration.add/` | Create route and form submission |
| `app/routes/_dashboard.master-data.yard-configuration.$id._index/` | Detail and lane status view |
| `app/routes/_dashboard.master-data.yard-configuration.$id.edit/` | Edit route and update submission |
| `app/components/yard-configuration-form.tsx` | Shared Create/Edit form and lane inputs |
| `app/components/yard-configuration.css` | Yard-scoped layout and presentation |
| `app/queries/yard-configuration.ts` | SDK queries, mutations, cache invalidation |
| `app/queries/bc-integration.ts` | Resource Sync and status query wiring |
| `app/sdk/` | Generated API contract; do not hand-edit |

## Backend References

The backend repository is the source of truth for the HTTP contract, schema,
permissions, persistence, sync lifecycle, and worker evidence:

- `backend-166-crt-integration-mapping/docs/production-planning/yard-configuration.md` (implemented rules and maintenance/source map)
- `backend-166-crt-integration-mapping/docs/production-planning/production-planning-discussion-checkpoint.md`
- `backend-166-crt-integration-mapping/docs/smoke-test/yard-configuration-resource-sync-local-live-testing.md`

Do not duplicate endpoint schemas or backend test evidence in this guide.

## Verification Boundary

Owner-reported `npm run typecheck` and `npm run build` are separate from browser
acceptance. Browser steps and results are maintained in the linked Yard browser
checklist. Preserve `PASS`, `NOT RUN`, and `DEFERRED` separately.
