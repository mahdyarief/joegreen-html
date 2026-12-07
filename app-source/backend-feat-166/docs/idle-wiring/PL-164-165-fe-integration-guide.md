# PL-164/PL-165 FE Integration Guide

## Summary

Backend menambahkan flow `UNDER_REVIEW` untuk replacement claim dan menambahkan replacement claim activity ke order timeline.

PM update 18/05/2026:

Replacement claim activity key/contract tetap disiapkan, tetapi persistence ke order timeline sedang di-hold sementara. FE bisa menyiapkan renderer `statusLabel`, tetapi jangan expect replacement claim activity muncul di `GET /v1/orders/:orderId/status-logs` sampai PM mengonfirmasi rollout timeline log.

FE perlu menyesuaikan:

- Button claim review: `under review`, `approve`, `reject`
- Render order timeline menggunakan `statusLabel`
- Gunakan field `permissions` dari backend untuk show/hide action button

## Review Actions

Endpoint:

```http
POST /v1/replacement-claims/:replacementClaimId/approval
```

Action yang tersedia:

```ts
type ReplacementClaimReviewAction = 'under_review' | 'approve' | 'reject'
```

### Mark Under Review

```json
{
  "action": "under_review"
}
```

Response:

```json
{
  "message": "Data updated successfully",
  "data": {
    "id": "claim-id",
    "status": "UNDER_REVIEW",
    "code": null
  }
}
```

### Approve

```json
{
  "action": "approve",
  "items": [
    {
      "id": "claim-item-id",
      "approvedQty": 2
    }
  ]
}
```

### Reject

```json
{
  "action": "reject",
  "note": "Claim photos are unclear"
}
```

## Claim Status Flow

Valid flow:

```text
SUBMITTED -> UNDER_REVIEW
SUBMITTED -> APPROVED
SUBMITTED -> REJECTED
UNDER_REVIEW -> APPROVED
UNDER_REVIEW -> REJECTED
```

`UNDER_REVIEW` optional. Admin boleh approve/reject langsung dari `SUBMITTED`.

Final status:

```text
APPROVED
REJECTED
CANCELLED
```

Final status tidak bisa direview lagi.

## Button Visibility

Global claim list dan claim detail sekarang return `permissions`.

Endpoints:

```http
GET /v1/replacement-claims
GET /v1/replacement-claims/:replacementClaimId
```

Response field:

```json
{
  "permissions": {
    "canMarkUnderReview": true,
    "canApprove": true,
    "canReject": true
  }
}
```

FE button mapping:

```ts
showUnderReviewButton = claim.permissions.canMarkUnderReview
showApproveButton = claim.permissions.canApprove
showRejectButton = claim.permissions.canReject
```

Expected behavior:

| Claim Status | Under Review | Approve | Reject |
| --- | ---: | ---: | ---: |
| `SUBMITTED` | show | show | show |
| `UNDER_REVIEW` | hide | show | show |
| `APPROVED` | hide | hide | hide |
| `REJECTED` | hide | hide | hide |
| `CANCELLED` | hide | hide | hide |

Important:

```http
GET /v1/orders/:orderId/replacement-claims
```

Endpoint by-order claim history tidak return `permissions`. Ini history-only.

## Order Timeline

Endpoint:

```http
GET /v1/orders/:orderId/status-logs
```

Replacement claim activity sekarang masuk ke order timeline.

Field baru:

```json
{
  "eventTypeCode": 22,
  "eventType": "REPLACEMENT_CLAIM_UNDER_REVIEW",
  "statusLabel": "Claim Under Review",
  "OrderReplacementClaimId": "claim-id"
}
```

FE render label timeline dengan:

```ts
displayStatus = record.statusLabel ?? mask(record.toStatus)
```

Jangan hanya render dari `toStatus`, karena replacement claim event tidak mengubah order status.

Contoh claim timeline row:

```json
{
  "OrderId": 31,
  "fromStatus": "order_confirmed",
  "toStatus": "order_confirmed",
  "eventTypeCode": 22,
  "eventType": "REPLACEMENT_CLAIM_UNDER_REVIEW",
  "statusLabel": "Claim Under Review",
  "OrderReplacementClaimId": "01942b3a-4444-7def-8abc-111122223333",
  "note": "Replacement claim is under review",
  "createdAt": "2026-02-27T03:15:00Z"
}
```

## Timeline Event Mapping

| eventType | statusLabel | note |
| --- | --- | --- |
| `REPLACEMENT_CLAIM_SUBMITTED` | `Replacement Claim Submitted` | `Customer submitted replacement claim` |
| `REPLACEMENT_CLAIM_UNDER_REVIEW` | `Claim Under Review` | `Replacement claim is under review` |
| `REPLACEMENT_CLAIM_APPROVED` | `Replacement Claim Approved` | `Admin approved replacement claim` |
| `REPLACEMENT_CLAIM_REJECTED` | `Replacement Claim Rejected` | `Admin rejected replacement claim` |

## Status Enum Update

Replacement claim status enum:

```ts
type ReplacementClaimStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
```

## FE Checklist

- [ ] Add `UNDER_REVIEW` to replacement claim status handling.
- [ ] Add `under_review` action payload.
- [ ] Show/hide review buttons from `claim.permissions`.
- [ ] Hide under review button after claim status becomes `UNDER_REVIEW`.
- [ ] Render order timeline label using `statusLabel ?? mask(toStatus)`.
- [ ] Do not expect `permissions` from `/v1/orders/:orderId/replacement-claims`.
