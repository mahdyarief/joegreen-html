# BC/Navision AI Handoff

Use this folder only for cross-cutting foundation context and temporary handoffs. Canonical BC behavior lives in `../features/`; [Yard/Resource Sync](../../production-planning/yard-configuration.md) owns the local Yard module and standalone Resource flow.

## Quick Start For A New Thread

Use this flow when starting an implementation thread:

1. Read the relevant feature document first.
2. Read `foundation-summary.md` only when the change touches shared BC infrastructure.
3. Tell the thread to start with audit and discussion only:

```text
Mulai fase 1 saja:
- audit file/context yang diperlukan
- jelaskan pemahaman, gaps, risiko, dan asumsi
- jangan bikin plan dulu
- jangan edit file dulu
```

After the audit discussion is accepted, continue with:

```text
Lanjut fase 2: buat plan implementasi dalam batch checklist. Jangan edit file dulu.
```

After the plan is approved, continue per batch:

```text
Approve plan. Gas batch 1. Jangan run build/type-check/migrate/install/start server, cukup infokan command verifikasi.
```

## Read Order

1. Customer BC sync: `../features/customer-bc-sync.md`.
2. Item/Product Master BC sync: `../features/item-product-master-bc-sync.md`.
3. BSO-as-Project: `../features/bso-as-project.md`.
4. SO staging: `../features/so-staging.md`.
5. Production Output: `../features/production-output.md`. For Yard/Resource changes, start with [the Yard guide](../../production-planning/yard-configuration.md).
6. Read the related contract only when endpoint or payload details are needed.
7. Read the related mapping file only when local storage or ownership decisions are needed.
8. Read `foundation-summary.md` and `entity-implementation-handoff.md` only for shared architecture or a new integration track.

## Historical References

These files are useful for audit/history, but should not be the first thing a new thread reads:

- `../metadata/*`
- `../http/*`

## Full Architecture Reference

Use this only when changing or questioning global architecture decisions:

- `../bc-integration-architecture-plan.md`

Examples:

- queue family changes
- scheduler activation strategy
- outbox status/retry/idempotency changes
- reference table strategy changes
- push/write architecture changes

Entity implementation threads should not read this by default unless their change touches one of those areas.

## Current MVP Track Order

1. Customer pull sync
2. Item + Item UOM pull sync
3. Blanket Sales Order pull sync
4. Standalone Resource pull sync; full Production Order pull is retired (shared readback helpers/history retained)
5. Sales Order push outbox
6. Production Entry / Output Quantity push outbox
7. Inventory Balance pull, after Navision confirms endpoint

## Deferred / Dependency Only

- Location: environment-configured for the current MVP; a local Location master remains deferred.
- Resource is now a standalone sync used by Yard and existing Generate QR/Production Entry references; see the Yard guide. This does not authorize BC Resource authoring or changes to QR/stock/push.
