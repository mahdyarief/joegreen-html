# app/routes/_dashboard.inventories.production-plan-demo/without-so-section.tsx

- Props · type · L19-L26 — type Props = { localProducts?: import("./debug/production-planning-debug-fixtures").DebugProduct[]; real?: boolean; rows: WithoutSoSource[]; onAdd: (source: WithoutSoSource) => void; onRemove: (id: string) => void; onQty: (id: string, qty: number | null) => void; };
- AddProductModal · function · L28-L125 — function AddProductModal({ rows, onAdd, onClose, real, localProducts }: Pick<Props, "rows" | "onAdd" | "real" | "localProducts"> & { onClose: () => void })
- add · function · L64-L77 — function add()
- WithoutSoSection · function · L127-L148 — function WithoutSoSection({ rows, onAdd, onRemove, onQty, real, localProducts }: Props)
