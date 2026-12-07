# BC/Navision Metadata Handoff

This folder contains the simplified Business Central API metadata handoff for JoeGreen E-Ordering.

Raw metadata dumps are not kept here so the folder stays lightweight and easy to read. If BC changes the API contract, rescan BC and update the summarized files in this folder.

## Files

| File | Purpose |
|---|---|
| `bc-metadata-findings.md` | Current source of truth and gotchas from metadata + UAT smoke tests. Read this first. |
| `bc-so-staging-runtime-findings.md` | Runtime SO staging behavior from UAT smoke tests, including partial/carry-over/qty failure rules. |
| `bc-metadata-summary.md` | Human-readable reference for entity sets, actions, fields, types, nullable flags, max lengths, keys, and navigation. |
| `bc-metadata-entities.json` | Structured metadata for AI/tooling when parsing is needed. |

## How To Use

1. Read `bc-metadata-findings.md` for decisions and important runtime behavior.
2. Read `bc-so-staging-runtime-findings.md` before changing SO staging/retry behavior.
3. Use `bc-metadata-summary.md` to verify field names, data types, nullable flags, max lengths, and navigation properties.
4. Use `bc-metadata-entities.json` for structured analysis or documentation/tool generation.

## Rules

- Do not use metadata nullable flags as the only source for required write fields.
- Required write fields must be confirmed from CRT/BC documentation and UAT smoke tests.
- For SO staging, treat `entryNo` as mandatory and unique even though metadata marks it nullable.
- For Production Entry, E-Ordering must allocate and send a positive unique `entryNo`; verify an echoed response value when present and reuse the same value for posting.
- For SO, `customerPoNo` is technically optional, but globally unique when provided.
- For BSO line availability, use `JGPIntegrationMgt_fnGetBSOLineLineAvailability`, not only `outstandingQuantity`.

## Current Focus

- Sales, Customer, Item, BSO, and SO staging use the environment-specific Marketing company.
- Production Order, Resource, and Production Entry use the Precast MY company.
- SO must be processed one SO at a time because `CreateSOFromStaging` does not accept a batch/order parameter.
- Create Production Order uses `actJGPProdOrderEntries` and `JGPIntegrationMgt_fnCreateReleasedProdOrderFromStaging`; concurrent triggers are accepted, each request is resolved by staging readback using its own `entryNo`, and ambiguous POST recovery still requires reconciliation before retry.
- Full metadata audit on 2026-09-16T09:07:11Z found no entity set, field, nullable, max length, key, or enum drift versus the current structured metadata.
