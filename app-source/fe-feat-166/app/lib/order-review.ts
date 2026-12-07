import { getOrderQuantityMultiplier } from "~/lib/order-creation";
import { roundWeightKg } from "~/lib/truck-tolerance";
import type { InformationFields } from "~/routes/_dashboard.projects.create-order/1-information-step";
import type { ProductFields } from "~/routes/_dashboard.projects.create-order/2-product-step";
import type { AccessoriesFields } from "~/routes/_dashboard.projects.create-order/3-accessories-step";

export const getOrderReviewProjection = (
  information: InformationFields,
  product: ProductFields,
  accessories: AccessoriesFields,
  isEdit = false,
) => {
  const multiplier = getOrderQuantityMultiplier(information, isEdit);
  if (multiplier === 1) {
    return {
      product,
      accessories,
      totalWeight: roundWeightKg(product.totalWeight + accessories.totalWeight),
    };
  }

  // Recalculate from final quantities, not previously rounded per-load weights.
  const panels = product.items.map((item) => {
    const quantity = item.quantity * multiplier;
    const unitWeight =
      Number(item.dryWeightPerM2 ?? 0) *
      (Number(item.widthMm ?? 0) / 1000) *
      (Number(item.length ?? 0) / 1000);
    return { ...item, quantity, totalWeight: roundWeightKg(unitWeight * quantity) };
  });
  const accessoryItems = accessories.items.map((item) => {
    const quantity = item.quantity * multiplier;
    return {
      ...item,
      quantity,
      totalWeight: roundWeightKg(Number(item.unitWeightKg ?? 0) * quantity),
    };
  });
  const projectedProduct = {
    ...product,
    items: panels,
    totalWeight: roundWeightKg(panels.reduce((sum, item) => sum + item.totalWeight, 0)),
  };
  const projectedAccessories = {
    ...accessories,
    items: accessoryItems,
    totalWeight: roundWeightKg(accessoryItems.reduce((sum, item) => sum + item.totalWeight, 0)),
  };

  return {
    product: projectedProduct,
    accessories: projectedAccessories,
    totalWeight: roundWeightKg(projectedProduct.totalWeight + projectedAccessories.totalWeight),
  };
};
