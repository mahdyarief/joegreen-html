# BC/Navision Integration AI Handoff

This compatibility entry point intentionally contains no duplicated implementation snapshot.

## Read Order

1. Start with the relevant current feature document:
   - `features/customer-bc-sync.md`
   - `features/item-product-master-bc-sync.md`
   - `features/bso-as-project.md`
   - `features/so-staging.md`
   - `features/production-output.md`
   - [Yard/Resource Sync](../production-planning/yard-configuration.md) for standalone Resource and local Yard configuration
2. Read `ai-handoff/foundation-summary.md` only for shared BC infrastructure or company-routing context.
3. Read the relevant file in `contracts/` for BC endpoint and payload details.
4. Read the relevant file in `mapping/` for local storage and ownership decisions.
5. Read `http/`, `metadata/`, or `testing/` only when auditing or verifying the related behavior.

## Folder Meaning

| Folder | Purpose |
| --- | --- |
| `features/` | Canonical current application behavior and boundaries. |
| `contracts/` | Current BC endpoint, key, field, and runtime behavior. |
| `mapping/` | BC-to-E-Ordering storage, ownership, and conversion rules. |
| `testing/` | Direct BC, application E2E, and UI verification procedures/evidence. |
| `http/` | REST Client requests for controlled smoke tests. |
| `metadata/` | BC metadata evidence for names, types, nullability, and keys. |
| `ai-handoff/` | Shared foundation context and temporary transition notes. |

For Production Output implementation ownership, rollback, or full removal, also read `production-output-change-index.md`.
