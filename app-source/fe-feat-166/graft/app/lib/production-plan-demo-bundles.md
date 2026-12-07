# app/lib/production-plan-demo-bundles.ts

- PlanningOrder · type · L3-L5 — type PlanningOrder = { id: number; orderCode: string; deliveryStartDate?: string | null; deliveryEndDate?: string | null } & Pick< V1DropdownOrdersGet200ResponseDataInner, "customerPoNumber" | "Project" >;
- SalesOrderLine · type · L6-L10 — type SalesOrderLine = Omit<V1DropdownOrdersOrderIdItemsGet200ResponseDataInner, "quantity"> & { quantity: number | null; orderId: number; orderCode: string; };
- CalculationInputs · type · L12-L16 — type CalculationInputs = Omit<V1DropdownOrdersOrderIdItemsGet200ResponseDataInner, "ItemId" | "snapWidthMm" | "snapDryWeightPerM2"> & { widthMm?: number | null; dryWeightPerM2?: number | null; };
- PlanningLine · type · L19-L23 — type PlanningLine = CalculationInputs & ( | { kind: "SO"; orderId: number; orderCode: string } | { kind: "WITHOUT_SO"; orderId?: never; orderCode?: never } | { kind: "EXTRA"; laneCode: string; orderId?: never; orderCode?: never } );
- planningSourceLabel · function · L25-L29 — function planningSourceLabel(line: PlanningLine): string
- BundleGroup · type · L31-L36 — type BundleGroup = { id: string; line: PlanningLine; pcsPerBundle: number; bundleCount: number; };
- BundleResult · type · L38-L42 — type BundleResult = { groups: BundleGroup[]; totalPcs: number; totalBundles: number; };
- isPositiveInteger · function · L44-L46 — function isPositiveInteger(value: unknown): value is number
- planningLineError · function · L49-L61 — function planningLineError(line: PlanningLine): string | undefined
- planningLineSignature · function · L64-L69 — function planningLineSignature(line: SalesOrderLine): string
- processAutoBundles · function · L72-L108 — function processAutoBundles(lines: PlanningLine[]): BundleResult
- add · function · L85-L87 — add = (pcsPerBundle: number, bundleCount: number)
