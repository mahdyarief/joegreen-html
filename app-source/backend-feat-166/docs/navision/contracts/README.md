# BC/Navision API Contracts

This folder stores the current technical contracts for JoeGreen E-Ordering x BC/Navision integration.

## Quick Status

The MVP API contract is technically confirmed enough to start architecture and implementation planning.

Confirmed:

- OAuth, read endpoints, metadata keys, and main response shapes.
- SO staging create and process flow.
- Create Production Order staging endpoint and trigger function.
- Production Entry create and post flow.

Still open:

- Inventory balance endpoint.
- Update/cancel SO flow.
- Production Entry posted-state readback and safe retry after an ambiguous write.
- Created official BC SO No. after SO process.
- Idempotency rules.

## How to Read

Read only the contract for the current task:

| Task | Contract |
|---|---|
| Customer sync | `../features/customer-bc-sync.md` |
| Item / Product Master sync | `../features/item-product-master-bc-sync.md` |
| Location reference | `location.contract.md` |
| Resource reference for Production Entry | `resource.contract.md` |
| BSO as Project | `../features/bso-as-project.md` |
| Released Production Order sync | `released-production-order.contract.md` |
| Generate QR to BC Production Order | `create-production-order.contract.md` |
| E-Ordering order to BC | `../features/so-staging.md` |
| QR/output to BC | `production-entry.contract.md` |

For Production Output changes, read `../features/production-output.md` first. The contracts define BC API behavior, not the end-to-end application flow.

## Source Priority

Use sources in this order:

1. `$metadata` from the custom BC API: technical field names, types, nullability, keys, navigation properties.
2. Smoke GET/POST responses: actual response shape, sample values, runtime behavior.
3. `BC Integration Details.pdf`: endpoints and POST mandatory fields from Navision.
4. `../doc_12_05_2026.md`: business scope and conceptual field list.
5. Canonical feature and mapping docs: approved E-Ordering behavior, storage, and ownership decisions.

## Status Labels

| Label | Meaning |
|---|---|
| `confirmed` | Verified from metadata, smoke response, PDF, or PM confirmation. |
| `assumption` | Reasonable implementation assumption, not yet confirmed by Navision. |
| `need confirm` | Must be confirmed before production behavior depends on it. |

## Related Files

- Metadata summary: `../metadata/bc-metadata-summary.md`
- Metadata findings: `../metadata/bc-metadata-findings.md`
- HTTP smoke files: `../http/`
- Business mapping analysis: `../mapping/`
