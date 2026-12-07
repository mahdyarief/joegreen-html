# app/routes/_dashboard.master-data.product._index/bc-item-import-debug.ts

- BcItemImportDebugScenario · type · L22-L23 — type BcItemImportDebugScenario = (typeof BC_ITEM_IMPORT_DEBUG_SCENARIOS)[number];
- DebugJob · type · L38-L42 — type DebugJob = { itemNos: string[]; createdAt: number; scenario: BcItemImportDebugScenario; };
- DebugBcItemSearchRow · type · L44-L48 — type DebugBcItemSearchRow = V1BcItemsSearchGet200ResponseDataItemsInner & { normalizedProductCode?: string | null; normalizedItemCode?: string | null; hasDimensionMismatch?: boolean; };
- createProgress · function · L52-L52 — createProgress = (percentage: number)
- item · function · L54-L80 — item = ( no: string, description: string, options: Partial<DebugBcItemSearchRow> = {}, ): DebugBcItemSearchRow
- wait · function · L144-L147 — wait = (ms: number)
- searchDebugBcItems · function · L149-L166 — searchDebugBcItems = async ( scenario: BcItemImportDebugScenario, limit = 50, ): Promise<V1BcItemsSearchGet200ResponseData>
- importDebugBcItems · function · L168-L189 — importDebugBcItems = async ( payload: V1BcItemsImportPostRequest, scenario: BcItemImportDebugScenario, ): Promise<V1BcItemsImportPost202ResponseData>
- createResult · function · L191-L237 — createResult = (job: DebugJob)
- getDebugBcItemImportStatus · function · L239-L304 — getDebugBcItemImportStatus = async ( jobId: string, ): Promise<V1BcItemsImportJobIdStatusGet200ResponseData>
