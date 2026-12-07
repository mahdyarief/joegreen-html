# app/routes/_dashboard.inventories.stock-management._index/partials/modal-stock-out.tsx

- BundleQR · type · L40-L43 — type BundleQR = { type: string; code: string; };
- parseQR · function · L45-L52 — function parseQR<T extends Record<string, string>>(input: string): Partial<T>
- Props · type · L54-L57 — type Props = { open: boolean; onClose: () => void; };
- ScannedBundle · type · L59-L63 — type ScannedBundle = V1QrBundleCodeGet200ResponseData & { key: string; isDifferentProject: boolean; totalQuantity: number; };
- OrderItem · type · L65-L67 — type OrderItem = V1QrOrderCodeGet200ResponseDataItemsInner & { key: string; };
- SelectCustomerFieldProps · type · L69-L72 — type SelectCustomerFieldProps = { disabled: boolean; onChange?: (value: any) => void; };
- SelectProjectFieldProps · type · L112-L116 — type SelectProjectFieldProps = { customerId?: string; disabled?: boolean; onChange?: (value: any) => void; };
- SelectOrderFieldProps · type · L156-L160 — type SelectOrderFieldProps = { projectId?: string; disabled?: boolean; onChange?: (value: any) => void; };
- StockOutModal · function · L204-L825 — StockOutModal = ({ open, onClose }: Props)
- handleRemoveBundle · function · L357-L359 — handleRemoveBundle = (key: string)
- handleBack · function · L361-L365 — handleBack = ()
- getScannedBundle · function · L393-L394 — getScannedBundle = (bundleRef?: string)
- handleSubmit · function · L442-L456 — handleSubmit = async ()
- handleClose · function · L458-L467 — handleClose = ()
- handleCloseResultModal · function · L469-L472 — handleCloseResultModal = ()
- renderScanBundlesStep · function · L627-L749 — renderScanBundlesStep = ()
