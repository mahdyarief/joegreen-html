export type OrderWeightItem = {
  category?: string | null;
  totalWeightKg?: number | null;
};

const ORDER_WEIGHT_CATEGORIES = new Set(["PANEL", "ACCESSORY"]);

export function calculateOrderItemsTotalWeight(
  items: OrderWeightItem[] = [],
) {
  return items.reduce((sum, item) => {
    if (!item.category || !ORDER_WEIGHT_CATEGORIES.has(item.category)) {
      return sum;
    }

    const weight = Number(item.totalWeightKg ?? 0);

    return Number.isFinite(weight) ? sum + weight : sum;
  }, 0);
}
