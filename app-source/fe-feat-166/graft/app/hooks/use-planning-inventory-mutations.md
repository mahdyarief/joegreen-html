# app/hooks/use-planning-inventory-mutations.ts

- InventoryApiError · type · L15-L15 — type InventoryApiError = AxiosError<RealPlanningErrorResponse> | Error;
- InventoryWriteOutcomeUnknownError · class · L18-L18 — class InventoryWriteOutcomeUnknownError extends Error
- rethrowWriteError · function · L20-L25 — function rethrowWriteError(error: unknown): never
- invalidate · function · L27-L30 — function invalidate(client: QueryClient, keys: QueryKey[])
- movementKeys · function · L32-L40 — function movementKeys(stockIn: boolean): QueryKey[]
- submitMovement · function · L42-L68 — async function submitMovement(body: InventoryMovementSubmitBody, stockIn: boolean)
- useInventoryMovement · function · L70-L83 — function useInventoryMovement(stockIn: boolean)
- useStockInPlanningInventory · function · L85-L85 — function useStockInPlanningInventory()
- useStockOutPlanningInventory · function · L86-L86 — function useStockOutPlanningInventory()
- useValidateProductionPlanReportLane · function · L88-L118 — function useValidateProductionPlanReportLane()
- refresh · function · L90-L99 — refresh = ()
