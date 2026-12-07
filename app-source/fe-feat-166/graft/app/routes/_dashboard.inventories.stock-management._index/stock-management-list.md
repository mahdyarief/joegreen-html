# app/routes/_dashboard.inventories.stock-management._index/stock-management-list.tsx

- StockManagementListProps · type · L9-L12 — type StockManagementListProps = { historyDestination?: (itemId: string) => string; showReadErrors?: boolean; };
- StockManagementList · function · L14-L122 — StockManagementList = ({ historyDestination, showReadErrors = false, }: StockManagementListProps = {})
- StockItem · type · L34-L34 — type StockItem = NonNullable<typeof data>["data"][number];
