# app/routes/_dashboard.master-data.customer-management._index/bc-customer-import-debug.ts

- BcCustomerImportDebugScenario · type · L22-L23 — type BcCustomerImportDebugScenario = (typeof BC_CUSTOMER_IMPORT_DEBUG_SCENARIOS)[number];
- DebugJob · type · L38-L42 — type DebugJob = { customerNos: string[]; createdAt: number; scenario: BcCustomerImportDebugScenario; };
- customer · function · L46-L66 — customer = ( no: string, name: string, options: Partial<V1BcCustomersSearchGet200ResponseDataItemsInner> = {}, ): V1BcCustomersSearchGet200ResponseDataItemsInner
- wait · function · L84-L87 — wait = (ms: number)
- searchDebugBcCustomers · function · L89-L106 — searchDebugBcCustomers = async ( scenario: BcCustomerImportDebugScenario, limit = 50, ): Promise<V1BcCustomersSearchGet200ResponseData>
- importDebugBcCustomers · function · L108-L129 — importDebugBcCustomers = async ( payload: V1BcCustomersImportPostRequest, scenario: BcCustomerImportDebugScenario, ): Promise<V1BcCustomersImportPost202ResponseData>
- createResult · function · L131-L179 — createResult = (job: DebugJob)
- getDebugBcCustomerImportStatus · function · L181-L244 — getDebugBcCustomerImportStatus = async ( jobId: string, ): Promise<V1BcCustomersImportJobIdStatusGet200ResponseData>
