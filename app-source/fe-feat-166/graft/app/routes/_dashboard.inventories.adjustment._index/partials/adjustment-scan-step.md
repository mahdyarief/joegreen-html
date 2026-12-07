# app/routes/_dashboard.inventories.adjustment._index/partials/adjustment-scan-step.tsx

- Props · type · L5-L8 — type Props = { isScanning: boolean; onSearchScan: (value: string) => void; };
- BundleQR · type · L10-L13 — type BundleQR = { type: "bundle"; code: string; };
- parseQR · function · L15-L22 — function parseQR<T extends Record<string, string>>(input: string): Partial<T>
- AdjustmentScanStep · function · L24-L67 — AdjustmentScanStep = ({ isScanning, onSearchScan }: Props)
