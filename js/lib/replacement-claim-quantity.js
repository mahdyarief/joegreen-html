// Mock only: ORD-09 and INV-04 S8 from workflow/requirement.md.
export const shortDeliveryReason = "SHORT_DELIVERY";

export function replacementClaimLimit(item, reasonCode, deliveryLine) {
  if (reasonCode === shortDeliveryReason) return deliveryLine?.shortPcs ?? 0;
  return Math.min(item.quantity, deliveryLine?.shippedPcs ?? item.quantity);
}
