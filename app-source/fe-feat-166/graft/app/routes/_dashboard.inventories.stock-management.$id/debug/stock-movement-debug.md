# app/routes/_dashboard.inventories.stock-management.$id/debug/stock-movement-debug.ts

- DebugScenario · type · L31-L31 — type DebugScenario = keyof typeof DEBUG_SCENARIOS;
- SubmitResult · type · L32-L32 — type SubmitResult = Awaited<ReturnType<typeof undoStockMovement>>;
- StockMovementDebugAdapter · type · L33-L37 — type StockMovementDebugAdapter = { queryKey: readonly unknown[]; preview: (movementId: number) => Promise<Preview>; submit: (movementId: number, body: UndoStockMovementBody) => Promise<SubmitResult>; };
- wait · function · L39-L39 — wait = (ms: number)
- blocked · function · L43-L48 — blocked = ( code: Movement["actions"]["undo"]["blockedReasonCode"], message: string, ): Movement["actions"]
- row · function · L50-L60 — function row(itemId: string, id: number, options: Partial<Movement> = {}): Movement
- createRows · function · L62-L95 — function createRows(itemId: string, scenario: DebugScenario): Movement[]
- debugError · function · L97-L103 — function debugError(message: string, code: string, status: number): AxiosError
- useStockMovementDebug · function · L105-L189 — function useStockMovementDebug(itemId: string)
- reset · function · L113-L120 — reset = (nextActive: boolean, nextScenario: DebugScenario)
- getDebugMovementPage · function · L191-L205 — function getDebugMovementPage(rows: Movement[], filters: { search: string; createdAt: string; page: number; pageSize: number; })
