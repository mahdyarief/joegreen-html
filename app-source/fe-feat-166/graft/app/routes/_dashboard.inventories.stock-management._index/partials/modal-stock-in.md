# app/routes/_dashboard.inventories.stock-management._index/partials/modal-stock-in.tsx

- BundleQR · type · L33-L36 — type BundleQR = { type: "bundle"; code: string; };
- parseQR · function · L38-L45 — function parseQR<T extends Record<string, string>>(input: string): Partial<T>
- Props · type · L47-L50 — type Props = { open: boolean; onClose: () => void; };
- isStockInEligibleStatus · function · L57-L58 — isStockInEligibleStatus = (status?: string | null)
- StockInModal · function · L60-L527 — StockInModal = ({ open, onClose }: Props)
- handleRemoveScannedItem · function · L72-L77 — handleRemoveScannedItem = (bundleCode?: string | null)
- handleConfirmScan · function · L249-L255 — handleConfirmScan = ()
- getScannedItem · function · L292-L293 — getScannedItem = (bundleRef?: string)
- handleClose · function · L343-L349 — handleClose = ()
- handleCloseResultModal · function · L351-L354 — handleCloseResultModal = ()
- renderScanStep · function · L361-L425 — renderScanStep = ()
- renderFormStep · function · L427-L471 — renderFormStep = ()
