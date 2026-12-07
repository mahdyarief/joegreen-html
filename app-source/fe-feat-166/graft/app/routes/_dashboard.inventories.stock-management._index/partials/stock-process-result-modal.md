# app/routes/_dashboard.inventories.stock-management._index/partials/stock-process-result-modal.tsx

- Props · type · L15-L20 — type Props = { open: boolean; type: "stock-in" | "stock-out"; result: StockProcessResult | null; onClose: () => void; };
- ItemStatus · type · L59-L59 — type ItemStatus = "SUCCESS" | "FAILED" | "IN_PROGRESS" | "PENDING";
- renderStatusPill · function · L83-L94 — renderStatusPill = (status: ItemStatus)
- StockProcessResultModal · function · L96-L237 — StockProcessResultModal = ({ open, type, result, onClose }: Props)
