# app/routes/_dashboard.inventories.stock-management.$id/hooks/useStockMovementDetailSearchParams.tsx

- StockMovementDetailFilterKey · type · L3-L3 — type StockMovementDetailFilterKey = "search" | "createdAt";
- parsePositiveInteger · function · L6-L22 — parsePositiveInteger = ( value: string | null, fallback: number, max?: number, )
- useStockMovementDetailSearchParams · function · L25-L74 — useStockMovementDetailSearchParams = ()
- updateFilterParam · function · L34-L48 — updateFilterParam = ( key: StockMovementDetailFilterKey, value?: string, )
- updatePaginationParams · function · L51-L62 — updatePaginationParams = ({ page, pageSize, }: { page: number; pageSize: number; })
