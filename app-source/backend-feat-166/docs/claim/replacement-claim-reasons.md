# Replacement Claim Reasons

Every new replacement claim item requires one `reasonCode`, regardless of whether the claim type is `PHYSICAL_REPLACEMENT` or `CREDIT`. The backend validates the code against the persisted `OrderItem.category`; it does not trust a client-provided category. This uses the existing batched order-item lookup during claim creation.

## Allowed Codes

- `PANEL`: `CRACK_BROKEN_PANEL` (Crack / Broken Panel), `SURFACE_FLATNESS` (Surface Flatness), `CHIPPED_EDGES` (Chipped Edges), `POROUS_SURFACE` (Porous Surface), `STAINED_SURFACE` (Stained Surface).
- `ACCESSORY`: `TOO_COARSE` (Too Coarse), `NOT_STICKY` (Not Sticky), `SLOW_SETTING` (Slow Setting), `OTHERS` (Others).

`OTHERS` is available only for accessories and does not require free text. Missing or unknown codes return a validation error (422); a known code mismatching the persisted item category returns a business error (400).

## API

- `POST /v1/replacement-claims`: submit one `reasonCode` on each `items[]` entry. There is no free-text claim reason field, including for `OTHERS`.
- `GET /v1/replacement-claims/:replacementClaimId` and `GET /v1/orders/:orderId/replacement-claims`: each item returns `reasonCode`, not `reason`. The frontend maps the code to the corresponding display label.
- `GET /v1/dropdown/orders/:orderId/items` remains unchanged and supplies item IDs, categories, and quantities for the claim form.

New claim items persist `reasonCode` and leave the retained `reason` database column `null`. The database `reasonCode` column remains nullable, but the create API requires it. Dropping the unused `reason` column and tightening `reasonCode` database nullability are separate cleanup work, not part of this change. Order eligibility, claim status and review lifecycle, quantity limits, and photo limits are unchanged.

## Claim Emails

Under-review and approved-claim emails load `reasonCode` with the existing batched claim-item query and map it to the canonical backend label, including `Others`. The email template payload shape and worker behavior are unchanged.
