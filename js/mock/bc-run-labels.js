// Integration Log Center labels: backend-feat-166 BcIntegrationLogCenterHelpers.ts (DIRECTION_LABELS, DOMAIN_LABELS,
// ACTION_LABELS, TRIGGER_TYPE_LABELS and the activityLabel rule in its row mapper).
const direction = { BC_TO_EORDERING: "BC to E-Ordering", EORDERING_TO_BC: "E-Ordering to BC" };
const domain = { CUSTOMER: "Customer", ITEM: "Product", BLANKET_SALES_ORDER: "Blanket Sales Order", PRODUCTION_ORDER: "Production Order",
  RESOURCE: "Resource", INVENTORY_BALANCE: "Inventory Balance", SO_STAGING: "Sales Order", PRODUCTION_ENTRY: "Production Output", SYSTEM: "System" };
const action = { PULL: "Pull", IMPORT: "Import", PUSH: "Push" };
const trigger = { MANUAL: "Manual", SCHEDULED: "Scheduled", EVENT: "System Event", RETRY: "Retry" };

export function bcRunLabels(run) {
  const domainLabel = domain[run.domain] ?? run.domain, actionLabel = action[run.action] ?? run.action;
  return { directionLabel: direction[run.direction] ?? run.direction, domainLabel, actionLabel,
    activityLabel: run.action === "PUSH" && run.domain === "PRODUCTION_ORDER" ? "Create Production Order" : `${actionLabel} ${domainLabel}`,
    triggerTypeLabel: trigger[run.triggerType] ?? run.triggerType };
}
