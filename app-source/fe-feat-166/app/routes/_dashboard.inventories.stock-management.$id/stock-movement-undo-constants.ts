import type { UndoStockMovementBody } from "~/queries/stock-movement";

export const STOCK_MOVEMENT_UNDO_REASON_LABELS = {
  WRONG_ITEM_SCANNED: "Wrong item scanned",
  WRONG_QUANTITY: "Wrong quantity",
  DUPLICATE_ENTRY: "Duplicate entry",
  DELIVERY_CANCELLED: "Delivery cancelled",
  OTHER: "Other",
} satisfies Record<UndoStockMovementBody["reasonCode"], string>;
