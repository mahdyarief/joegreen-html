# Yard Configuration Browser Test

- Updated: 2026-11-20.
- Scope: real FE Yard Configuration against verified LOCAL FE/BE services.
- Evidence source: executed browser checks from the local Yard verification.
- Do not share credentials, tokens, or private response data.

## Preparation

- FE: `http://localhost:5173`.
- BE: `http://localhost:3000` with LOCAL health/readiness available.
- Use the retained local Yard fixture and the permission accounts supplied in
  the backend smoke-test checklist.
- Owner runs `npm run typecheck`, `npm run build`, and the development server.
- Confirm the target is LOCAL before creating or editing any fixture.

## Test Results

### Retained M3 Fixture

UUIDs verified on 2026-11-20 by an exact-name, read-only SELECT against LOCAL DB.
No fixture was created or changed during this lookup.

| Field | Value |
| --- | --- |
| CandidateId | `476eab00-e4b2-11f1-8b24-683e26711410` |
| YardConfigurationId | `01a1f89f-5208-7413-b1ab-48b399a53549` |
| Name | `LANAYA-TEST-20261120-M3-EDIT` |
| Status | ACTIVE (confirmed by lookup) |
| Last browser-tested capacities | 13 lanes; total 1,320 m; M3-01 = 120 m; other lanes = 100 m |
| Disposition | Retained for follow-up testing; no cleanup |

Capacity values above refer to the earlier browser evidence; the UUID lookup did
not re-run capacity or Resource Sync tests. All NOT RUN/DEFERRED cases below
retain their status, including manage-only permission (DEFERRED).

### TC-01 - Route And Permission Visibility

**Status: PASS.**

1. Login with an account without Yard read permission.
2. Open the Yard Configuration route.
3. Repeat with read-only, create-only, and update-only accounts.

**Checklist:**

- [x] No-read account receives the existing forbidden behavior.
- [x] Read-only account can view List and Detail without Add, Edit, or Sync.
- [x] Create account sees Add without Edit or Sync.
- [x] Update account sees Edit without Add or Sync.
- [x] Admin with read and system-setting manage access can use Resource Sync.

### TC-02 - List, Search, Empty State, And Detail

**Status: PASS for executed cases.**

1. Open the List route and verify the retained Yard fixture.
2. Search for a matching and a non-matching Yard.
3. Open Detail and use the lane-status filter.

**Checklist:**

- [x] List displays Yard name, status, lane count, and total capacity.
- [x] Search returns matching and non-matching results as expected.
- [x] Empty results show the shared empty illustration.
- [x] Detail displays configured lanes and the total capacity.
- [x] Lane filtering changes visible rows and keeps totals correct.
- [x] Lane counter uses the correct singular/plural wording.

### TC-03 - Create Yard Configuration

**Status: PASS for executed case.**

1. Open Add Yard Configuration with a create-permitted account.
2. Select an eligible Yard and configure its lanes.
3. Use the initial-capacity helper, review the lane table, and save once.
4. Return to List and open the created record.

**Checklist:**

- [x] Eligible Yard and lane data load from the backend.
- [x] Initial capacity applies only to untouched available lanes.
- [x] Lane capacities and total Yard Capacity are displayed correctly.
- [x] Save creates one Yard configuration.
- [x] List and Detail show the saved result after navigation/refetch.

### TC-04 - Edit Yard Configuration

**Status: PASS for executed case.**

1. Open the retained Yard fixture in Edit.
2. Change the Yard name and one lane capacity.
3. Save once and return to List/Detail.

**Checklist:**

- [x] Existing lane values are loaded into the form.
- [x] Yard name and lane capacity changes are persisted together.
- [x] The updated total is reflected in List and Detail.
- [x] The form uses the expected Updated Successfully notification.

### TC-05 - Resource Sync And Refresh

**Status: PASS for enqueue and observed status behavior; publication refresh is NOT RUN.**

1. Use an account with system-setting manage permission.
2. Click `Sync From BC`.
3. Observe the busy/idle state and List refresh behavior.

**Checklist:**

- [x] Sync action is visible only with the required permission.
- [x] Enqueue succeeds and shows the existing success notification.
- [x] Sync status is used for operational refresh and does not replace List data.
- [ ] List refresh after a completed publication with changed resources.
- [ ] New/returning/Missing reconciliation with a changed-resource fixture.

## Not Run Or Deferred

- Stale version/409 conflict through the browser.
- Candidate endpoint failure and dropdown Retry interaction.
- Resource Sync publication completion and List refresh with changed resources.
- Full New/returning/Missing lane fixture coverage.
- Narrow-screen/mobile browser pass.
- Manage-only account with Yard read permission assigned separately; the existing
  fixture lacked the combined permission and no global assignment was changed.

## Evidence And Handoff

| Evidence | Status | Ownership |
| --- | --- | --- |
| TC-01 to TC-04 browser checks | Executed PASS | FE browser verification |
| TC-05 enqueue and observed status | Executed PASS | FE browser verification |
| `npm run typecheck` and `npm run build` | Owner-reported PASS | FE owner |
| Publication completion, changed-resource refresh, conflict, retry, responsive, and full lane reconciliation | NOT RUN/DEFERRED | Follow-up QA |

This checklist is the FE browser evidence for handoff. It does not certify the
backend API, DB, worker, or release acceptance.

## Backend Cross-Reference

API, DB, worker, permission, fixture, sync retry, and rollback evidence remain in:

`backend-166-crt-integration-mapping/docs/smoke-test/yard-configuration-resource-sync-local-live-testing.md`

Implemented rules and maintenance guidance belong to the backend repository's
`docs/production-planning/yard-configuration.md`; exact HTTP schemas remain in BE OpenAPI.
The checkpoint retains future decisions. This document owns only FE browser evidence.
