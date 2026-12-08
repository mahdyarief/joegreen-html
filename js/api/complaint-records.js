import { orders, replacementClaims } from "../mock/orders.js";
import { projects } from "../mock/projects.js";
import { customers } from "../mock/customers.js";
import { formatReplacementClaimReason } from "../pages/orders/replacement-claim-reasons.js";

// Source: backend docs/reports/customer_complaint.md, Counting Rules and Product Identity and Snapshots.
export const complaintStatusKeys = {
  UNDER_REVIEW: "underReview", APPROVED: "approved", REJECTED: "rejected", CANCELLED: "cancelled",
};

export function complaintRecords() {
  return replacementClaims.filter(claim => Object.hasOwn(complaintStatusKeys, claim.status)).flatMap(claim => {
    const order = orders.find(row => row.id === claim.OrderId);
    if (!order) return [];
    const project = projects.find(row => row.id === order.ProjectId) ?? order.Project;
    const customer = customers.find(row => row.id === (project?.customerId ?? project?.CustomerId)) ?? project?.Customer;
    return claim.items.flatMap(item => {
      const ordered = order.Items.find(row => row.id === item.OrderItemId);
      if (!ordered) return [];
      const panel = ordered.category === "PANEL";
      const uom = panel ? "PCS" : ordered.snapUnitOfMeasure?.trim() || null;
      const variant = panel ? ordered.lengthMm ?? ordered.ItemId ?? ordered.id : uom;
      return [{
        id: item.id, replacementClaimId: claim.id, replacementCode: claim.code,
        OrderId: order.id, orderCode: order.orderCode, ProjectId: order.ProjectId, projectName: project?.name,
        CustomerId: customer?.id, customerCompany: customer?.company, createdAt: claim.createdAt, status: claim.status,
        ProductMasterId: ordered.ProductMasterId, ItemId: ordered.ItemId ?? null, category: ordered.category,
        productKey: JSON.stringify([ordered.category, ordered.ProductMasterId, variant]),
        productName: ordered.snapProductName, productCode: (panel ? ordered.itemCode : ordered.snapProductCode) ?? null,
        uom, reasonCode: item.reasonCode, reasonLabel: formatReplacementClaimReason(item.reasonCode), quantity: item.claimQty,
      }];
    });
  });
}
