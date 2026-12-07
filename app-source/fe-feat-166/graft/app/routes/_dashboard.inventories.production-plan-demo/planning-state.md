# app/routes/_dashboard.inventories.production-plan-demo/planning-state.ts

- SalesOrderSource · type · L13-L20 — type SalesOrderSource = { real?: boolean; line: SalesOrderLine; checked: boolean; qtyToPlan: number | null; unavailable?: boolean; eligibilityChecked?: boolean; };
- WithoutSoSource · type · L22-L26 — type WithoutSoSource = Omit<Extract<PlanningLine, { kind: "WITHOUT_SO" }>, "quantity"> & { qtyToPlan: number | null; sourceIssue?: string; eligibilityChecked?: boolean; };
- OrderLoad · type · L28-L30 — type OrderLoad = | { status: "loading" | "error" } | { status: "ready"; lines: SalesOrderLine[]; real?: boolean };
- PlanningState · type · L32-L51 — type PlanningState = { real?: boolean; realLanes?: RealPlanningLaneOption[]; /** Supplied only by local debug fixtures; real API data never populates this. */ previewOccupancy?: Record<string, PreviewLaneOccupancy>; version?: number; productionDueDate?: string; orderIds: Set<number>; orderLoads: Partial<Record<number, OrderLoad["status"]>>; salesSources: SalesOrderSource[]; withoutSo: WithoutSoSource[]; bundles: BundleResult | null; error: string | null; sourceRevision: number; yardCode: string | undefined; lanesByGroup: LaneSelections; allocation: LaneResult | null; laneError: string | null; extras: ExtraItem[]; };
- PlanningAction · type · L53-L72 — type PlanningAction = | { type: "reduce-to-fit"; expectedState: PlanningState; result: ReduceSuccess } | { type: "hydrate-edit"; state: PlanningState } | { type: "reset-calculation"; corrections?: Pick<PlanningState, "salesSources" | "withoutSo"> } | { type: "lane-data"; lanes: RealPlanningLaneOption[] } | { type: "orders"; ids: Set<number> } | { type: "order-load"; orderId: number; load: OrderLoad } | { type: "check"; id: string; checked: boolean } | { type: "check-order"; orderId: number; checked: boolean } | { type: "sales-qty"; id: string; qty: number | null } | { type: "add-product"; source: WithoutSoSource } | { type: "remove-product"; id: string } | { type: "product-qty"; id: string; qty: number | null } | { type: "process" } | { type: "yard"; code: string | undefined } | { type: "lanes"; groupKey: string; codes: string[] } | { type: "reset-lanes" } | { type: "add-extra"; extra: ExtraItem; allocation: LaneResult } | { type: "remove-extra"; id: string } | { type: "process-lanes" };
- remainingQty · function · L80-L89 — function remainingQty({ line, real }: SalesOrderSource): number | null
- projectSalesLine · function · L91-L94 — function projectSalesLine(source: SalesOrderSource, quantity: number): PlanningLine
- salesSourceError · function · L96-L107 — function salesSourceError(source: SalesOrderSource): string | undefined
- productSourceError · function · L109-L111 — function productSourceError(source: WithoutSoSource): string | undefined
- calculationSources · function · L114-L122 — function calculationSources({ salesSources, withoutSo }: Pick<PlanningState, "salesSources" | "withoutSo">)
- invalidateSources · function · L124-L126 — function invalidateSources(state: PlanningState): PlanningState
- previewPlanningReduction · function · L128-L139 — function previewPlanningReduction(state: PlanningState): ReduceResult
- planningLaneOptions · function · L141-L143 — function planningLaneOptions(state: PlanningState)
- clearAllocation · function · L145-L147 — function clearAllocation(state: PlanningState): PlanningState
- refreshSalesProjections · function · L150-L165 — function refreshSalesProjections(state: PlanningState, sources: SalesOrderSource[]): PlanningState
- update · function · L152-L155 — update = (line: PlanningLine): PlanningLine
- hasUnreadyOrders · function · L167-L173 — function hasUnreadyOrders(state: PlanningState): boolean
- planningReducer · function · L176-L347 — function planningReducer(state: PlanningState, action: PlanningAction): PlanningState
