---
description: Canonical QR label print architecture across backend and worker
---

# QR Label Print Architecture

## Summary

QR label print uses a **worker-centric hybrid** model:

- **Worker** is the canonical production generator for final PDF artifacts
- **Backend** keeps a thin **sync** render path for testing/internal print only
- Both paths must produce the same 40x20mm label output

This document is the source of truth for QR label print behavior across:

- **backend**
- **worker**

---

## Ownership

| Layer | Responsibility |
|------|----------------|
| **Worker** | Canonical artifact generation, async export, persisted PDF artifact |
| **Backend** | Existing print endpoint, artifact streaming, explicit sync override for testing |

Rules:

- Default production print path = **worker artifact**
- Backend sync path is **not** automatic production routing
- Backend sync path exists only for **testing/internal validation**

---

## Request Flow

Endpoint:

```text
GET /v1/qr-batches/:id/print/pdf
```

Behavior:

1. Default request:
   - use existing worker-generated PDF artifact
2. Explicit testing override:
   - send `mode=sync`
   - backend renders 40x20mm label PDF directly

Rules:

- No threshold-based branching
- No separate print endpoint
- `mode=sync` is additive and optional

---

## Label Contract

Every label page must render:

1. QR image
2. `itemCodeLine1`
3. `itemCodeLine2`
4. printed date
5. `PCS : {piecesCount}`

Layout rules:

- Label text block is on the left
- QR image is on the right

Display rules:

- Item code is split into **2 rows**
- Split point is **before the length segment**
- Bundle suffix remains on the second row
- The split is driven by `QR_LABEL_PRINT.DISPLAY_BUNDLE_CODE_PATTERN`, anchored from
  the right so a change to any dimension segment width cannot shift the split point
- The wire tail is matched generically, **not enumerated**. An enumerated list went
  stale once already: it covered only `W##`, `NV` and `N00`, so `V##`, `T##`, `F##`
  and `N0V` fell back to a clipped single row in production
- The split returns a `trusted` flag. It never changes what is printed — it records
  whether the split was derived or guessed, so a fallback can be logged and tested
  instead of passing silently. Non-panel codes (accessories) legitimately return
  `trusted: false`

Supported wire tails — all seven must split correctly:

| Tail | `wireType` | Example bundle code |
|---|---|---|
| `W##` | `WIRED` | `PC20064146001000W60-0008` |
| `V##` | `V_SHAPE` | `PC20064146001000V54-0008` |
| `T##` | `TWELVE` | `PC20064146001000T30-0008` |
| `F##` | `REAR` | `PC20064146001000F45-0008` |
| `N00` | `NON_WIRE` | `PC20064146001000N00-0008` |
| `NV` | `NON_WIRE_V` | `PC20064146001000NV-0008` |
| `N0V` | `NON_WIRE_V_GROOVE` | `PC20064146001000N0V-0008` |
- Date source = **`QrBatch.createdAt`**
- Date format = **`DD MMM YYYY`**
- Timezone = **`Asia/Singapore`**

Example:

```text
PC2006414600
1000W60-0008
08 Apr 2026
PCS : 5
```

---

## Do / Don't

### Do

- Treat worker as canonical output owner
- Keep backend sync output in parity with worker
- Reuse the same item-code split and date-format rules in both repos
- Keep the split pattern byte-identical across backend, worker, and the mobile app
  (`src/constants/panelCode.ts`) — a bundle must not look different depending on
  which path printed it
- Keep print contract simple and explicit for AI and humans

### Don't

- Reintroduce threshold-based print branching
- Enumerate wire tails in the split pattern again — that list is what went stale
- Treat backend sync as the normal production path
- Let backend and worker label layouts drift
- Reuse old wording that implies artifact uses a legacy template

---

## Key Implementation Points

Backend:

- Print endpoint: `QrBatchController.handleStreamPdf`
- Print artifact decision: `GetQrBatchPrintArtifactUseCase`
- Sync PDF renderer: `QrBatchLabelPdfHelper`

Worker:

- Export handler: `qrBatchExport/handler.ts`
- Artifact/data preparation: `qrBatchExport/artifact.ts`
- PDF renderer: `qr_batch_pdf.service.ts`

## Related Docs

- Worker companion doc:
  `worker/.agent/workflows/qr-label-print-worker.md`
