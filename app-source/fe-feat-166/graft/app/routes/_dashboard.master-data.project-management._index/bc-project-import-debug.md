# app/routes/_dashboard.master-data.project-management._index/bc-project-import-debug.ts

- BcProjectImportDebugScenario · type · L20-L21 — type BcProjectImportDebugScenario = (typeof BC_PROJECT_IMPORT_DEBUG_SCENARIOS)[number];
- DebugJob · type · L34-L38 — type DebugJob = { bsoNos: string[]; createdAt: number; scenario: BcProjectImportDebugScenario; };
- project · function · L42-L64 — project = ( no: string, projectCode: string, projectName: string, sellToCustomerNo: string, options: Partial<V1BcProjectsSearchGet200ResponseDataItemsInner> = {}, ): V1BcProjectsSearchGet200ResponseDataItemsInner
- importedProject · function · L66-L80 — importedProject = ( no: string, projectCode: string, projectName: string, sellToCustomerNo: string, )
- completedProject · function · L83-L91 — completedProject = ( no: string, projectCode: string, projectName: string, sellToCustomerNo: string, )
- wait · function · L137-L140 — wait = (ms: number)
- searchDebugBcProjects · function · L142-L168 — searchDebugBcProjects = async ( scenario: BcProjectImportDebugScenario, limit = 50, ): Promise<V1BcProjectsSearchGet200ResponseData>
- importDebugBcProjects · function · L170-L191 — importDebugBcProjects = async ( payload: V1BcProjectsImportPostRequest, scenario: BcProjectImportDebugScenario, ): Promise<V1BcProjectsImportPost202ResponseData>
- createResult · function · L193-L237 — createResult = (job: DebugJob)
- getDebugBcProjectImportStatus · function · L239-L299 — getDebugBcProjectImportStatus = async ( jobId: string, ): Promise<V1BcProjectsImportJobIdStatusGet200ResponseData>
