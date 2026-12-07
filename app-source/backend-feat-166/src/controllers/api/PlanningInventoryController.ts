import { validateProductionPlanReportLaneUseCase } from "../../usecases/productionPlanReport/ValidateProductionPlanReportLaneUseCase";
import {
    listProductionPlanReportsUseCase,
    getProductionPlanReportSummaryUseCase,
} from "../../usecases/productionPlanReport/ListProductionPlanReportsUseCase";
import { getProductionPlanReportUseCase } from "../../usecases/productionPlanReport/GetProductionPlanReportUseCase";
import { submitPlanningInventoryMovementUseCase } from "../../usecases/inventoryMovement/SubmitPlanningInventoryMovementUseCase";
import { Request, Response } from "express";
import { langHelper } from "../../helpers/LangHelper";
import { lookupPlanningInventoryBundleUseCase } from "../../usecases/inventoryMovement/LookupPlanningInventoryBundleUseCase";
import { listInventoryMovementsUseCase } from "../../usecases/inventoryMovement/ListInventoryMovementsUseCase";

/** HTTP adapters for local Planning inventory movements and Production Plan Report. */
export class PlanningInventoryController {
    async handleLookup(req: Request, res: Response) {
        /*
          #swagger.tags = ['PlanningInventory']
          #swagger.operationId = 'lookupPlanningInventoryBundle'
          #swagger.summary = 'Look up a Planning Bundle by its issued code'
          #swagger.description = 'Authenticated only, no additional module permission. Exact primary lookup, including ineligible operational states. Draft/absent 404; corrupt required graph or missing Process Item binding controlled 500. Nullable artifact/BC metadata does not block lookup.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters['code'] = {in:'query',required:true,description:'Trimmed issued Planning Bundle code.',example:'PANEL-A-1000-261125','@schema':{type:'string',nullable:false,minLength:1,maxLength:52}}
          #swagger.responses[200] = {description:'Planning Bundle projection; submit revalidates eligibility.',content:{'application/json':{schema:{$ref:'#/components/schemas/PlanningInventoryLookupResponse'}}}}
          #swagger.responses[400] = {description:'Invalid lookup input',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[401] = {description:'Authentication required',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[404] = {description:'Unknown code or Draft bundle',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[500] = {description:'Incomplete persisted graph; no repair performed by GET',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
        */
        const data = await lookupPlanningInventoryBundleUseCase.execute(
            req.query,
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    async handleHistory(req: Request, res: Response) {
        /*
          #swagger.tags = ['PlanningInventory']
          #swagger.operationId = 'listInventoryMovements'
          #swagger.summary = 'List new inventory ledger events for one Item'
          #swagger.description = 'Requires inventory.stock_movement.read. Header rows ordered createdAt DESC/id DESC. MV-prefix search or reference contains; date converted to UTC bounds using display timezone. No BC/Undo or legacy ledger enrichment. Item header remains a separate unchanged read.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters['ItemId'] = {in:'query',required:true,description:'Item UUID scoping every history row; separate from movement ID.',example:'019a3210-0000-7000-8000-000000000001','@schema':{type:'string',format:'uuid',nullable:false}}
          #swagger.parameters['search'] = {in:'query',required:false,description:'Trimmed MV-prefix code search or Planning reference contains; blank disables search.',example:'MV-2611-','@schema':{type:'string',maxLength:150,nullable:false}}
          #swagger.parameters['createdAt'] = {in:'query',required:false,description:'Calendar event date in the display timezone; reader converts to UTC bounds.',example:'2026-11-25','@schema':{type:'string',format:'date',nullable:false}}
          #swagger.parameters['timezone'] = {in:'query',required:false,description:'IANA display timezone; defaults to configured APP_TZ.',example:'Asia/Singapore','@schema':{type:'string',maxLength:100,nullable:false}}
          #swagger.parameters['page'] = {in:'query',required:false,description:'Positive page number; combined page/size must have safe integer offset.',example:1,'@schema':{type:'integer',minimum:1,maximum:9007199254740991,default:1,nullable:false}}
          #swagger.parameters['pageSize'] = {in:'query',required:false,description:'Maximum movement headers per page.',example:10,'@schema':{type:'integer',minimum:1,maximum:100,default:10,nullable:false}}
          #swagger.responses[200] = {description:'Paged movement headers; empty pageNum is zero.',content:{'application/json':{schema:{$ref:'#/components/schemas/InventoryMovementHistoryResponse'}}}}
          #swagger.responses[401] = {description:'Authentication required',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[403] = {description:'Read permission denied',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[422] = {description:'Localized query validation errors',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[500] = {description:'Unexpected or inconsistent persisted state',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
        */
        const data = await listInventoryMovementsUseCase.execute(req.query);
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    async handleStockIn(req: Request, res: Response) {
        /*
          #swagger.tags = ['PlanningInventory']
          #swagger.operationId = 'stockInPlanningInventoryBundles'
          #swagger.summary = 'Stock In whole Planning Bundles'
          #swagger.description = 'Requires inventory.stock_movement.stock_in. QR_GENERATED or STOCK_OUT to IN_STOCK; validated Lane blocks all IN/re-IN. One atomic transaction per Item, partial request success. SUCCESS only after commit; no BC/queue/SO counter change. HTTP 200 means known outcomes, not all succeeded. No automatic replay/idempotency guarantee.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.requestBody = {required:true,content:{'application/json':{schema:{$ref:'#/components/schemas/InventoryMovementSubmitBody'}}}}
          #swagger.responses[200] = {description:'Ordered known per-bundle outcomes.',content:{'application/json':{schema:{$ref:'#/components/schemas/InventoryMovementSubmitResponse'}}}}
          #swagger.responses[401] = {description:'Authentication required',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[403] = {description:'Stock In permission denied',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[422] = {description:'Invalid request body',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[500] = {description:'Request-level failure; uncertain commit is not a fabricated per-bundle failure',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
        */
        const data = await submitPlanningInventoryMovementUseCase.execute(
            { body: req.body, actorId: res.locals.userActive.id },
            "IN",
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    async handleStockOut(req: Request, res: Response) {
        /*
          #swagger.tags = ['PlanningInventory']
          #swagger.operationId = 'stockOutPlanningInventoryBundles'
          #swagger.summary = 'Stock Out whole Planning Bundles'
          #swagger.description = 'Requires inventory.stock_movement.stock_out. IN_STOCK to STOCK_OUT, including validated Lanes. One transaction per Item; insufficient balance rejects every eligible bundle of that Item. First-OUT milestone once; reached-IN counters unchanged. No order/project input, BC or queue. No blind replay after uncertain outcome.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.requestBody = {required:true,content:{'application/json':{schema:{$ref:'#/components/schemas/InventoryMovementSubmitBody'}}}}
          #swagger.responses[200] = {description:'Ordered known per-bundle outcomes.',content:{'application/json':{schema:{$ref:'#/components/schemas/InventoryMovementSubmitResponse'}}}}
          #swagger.responses[401] = {description:'Authentication required',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[403] = {description:'Stock Out permission denied',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[422] = {description:'Invalid request body',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[500] = {description:'Request-level failure; uncertain commit is not a fabricated per-bundle failure',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
        */
        const data = await submitPlanningInventoryMovementUseCase.execute(
            { body: req.body, actorId: res.locals.userActive.id },
            "OUT",
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    async handleSummary(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductionPlanReport']
          #swagger.operationId = 'getProductionPlanReportSummary'
          #swagger.summary = 'Get four current-progress cards for a planning due-date period'
          #swagger.description = 'INTERNAL; inventory.production_plan_report.read. Required inclusive DATEONLY period, at most three calendar months with clamp. Membership by due date; progress is current, not a historical cutoff. One stored-header aggregate; independent live read from List.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters['dueDateFrom'] = {in:'query',required:true,description:'Inclusive Planning due-date start; DATEONLY without timezone conversion.',example:'2026-11-01','@schema':{type:'string',format:'date',nullable:false}}
          #swagger.parameters['dueDateTo'] = {in:'query',required:true,description:'Inclusive end, at most From plus three calendar months with month-end clamp.',example:'2026-11-30','@schema':{type:'string',format:'date',nullable:false}}
          #swagger.responses[200] = {description:'Combined total-weighted percentage, rounded to two decimals; null if planned zero.',content:{'application/json':{schema:{$ref:'#/components/schemas/ProductionPlanReportSummaryResponse'}}}}
          #swagger.responses[401] = {description:'Authentication required',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[403] = {description:'Internal audience or report read denied',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[422] = {description:'Invalid date range',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[500] = {description:'Unexpected or inconsistent persisted state',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
        */
        const data = await getProductionPlanReportSummaryUseCase.execute(
            req.query,
            res.locals.userActive,
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    async handleReports(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductionPlanReport']
          #swagger.operationId = 'listProductionPlanReports'
          #swagger.summary = 'List Processed planning reports by due date'
          #swagger.description = 'INTERNAL; inventory.production_plan_report.read. Required inclusive DATEONLY period at most three calendar months with clamp. No timezone, Yard, status or search filter. Current stored progress, original denominators include validated gaps. Order productionDueDate DESC/id DESC.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters['dueDateFrom'] = {in:'query',required:true,description:'Inclusive Planning due-date start; DATEONLY without timezone conversion.',example:'2026-11-01','@schema':{type:'string',format:'date',nullable:false}}
          #swagger.parameters['dueDateTo'] = {in:'query',required:true,description:'Inclusive end, at most From plus three calendar months with month-end clamp.',example:'2026-11-30','@schema':{type:'string',format:'date',nullable:false}}
          #swagger.parameters['page'] = {in:'query',required:false,description:'Positive page number with safe integer offset arithmetic.',example:1,'@schema':{type:'integer',minimum:1,maximum:9007199254740991,default:1,nullable:false}}
          #swagger.parameters['pageSize'] = {in:'query',required:false,description:'Maximum Processed Planning records per page.',example:10,'@schema':{type:'integer',minimum:1,maximum:100,default:10,nullable:false}}
          #swagger.responses[200] = {description:'Paged report summaries; empty period returns pageNum zero.',content:{'application/json':{schema:{$ref:'#/components/schemas/ProductionPlanReportListResponse'}}}}
          #swagger.responses[401] = {description:'Authentication required',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[403] = {description:'Internal audience or report read denied',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[422] = {description:'Invalid dates or pagination',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[500] = {description:'Unexpected or inconsistent persisted state',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
        */
        const data = await listProductionPlanReportsUseCase.execute(
            req.query,
            res.locals.userActive,
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    async handleReportDetail(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductionPlanReport']
          #swagger.operationId = 'getProductionPlanReport'
          #swagger.summary = 'Get complete bounded report Detail'
          #swagger.description = 'INTERNAL; inventory.production_plan_report.read. One primary REPEATABLE READ snapshot, at most 100 Lanes/100 Sources/1000 total allocation lines, overflow fails rather than truncates. No query or expand/page request. canValidate combines business eligibility and action permission resolved once. No bundle/file hydration.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters['id'] = {in:'path',required:true,description:'Planning UUID.',example:'019a3210-0000-7000-8000-000000000001','@schema':{type:'string',format:'uuid',nullable:false}}
          #swagger.responses[200] = {description:'Full saved Lane/Source progress snapshot.',content:{'application/json':{schema:{$ref:'#/components/schemas/ProductionPlanReportDetailResponse'}}}}
          #swagger.responses[401] = {description:'Authentication required',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[403] = {description:'Internal audience or report read denied',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[404] = {description:'PLAN_REPORT_NOT_FOUND: missing or non-Processed planning',content:{'application/json':{schema:{$ref:'#/components/schemas/ProductionPlanReportErrorResponse'}}}}
          #swagger.responses[422] = {description:'Invalid Planning UUID',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[500] = {description:'Inconsistent persisted state or supported response bound exceeded',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
        */
        const data = await getProductionPlanReportUseCase.execute(
            req.params,
            res.locals.userActive,
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    async handleValidateLane(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductionPlanReport']
          #swagger.operationId = 'validateProductionPlanReportLane'
          #swagger.summary = 'Irreversibly validate a partially stocked saved Lane'
          #swagger.description = 'INTERNAL; inventory.production_plan_report.validate, implying report read only. Atomic gap invalidation, Lane closure and SO-owned PCS release. No stock/ledger/BC mutation. Conflict precedence: ALREADY_VALIDATED, COMPLETED, NO_STOCK_IN, PROGRESS_CHANGED. Expected count is a stale-view guard. No automatic POST replay; response loss requires GET review without request attribution.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters['id'] = {in:'path',required:true,description:'Planning UUID.',example:'019a3210-0000-7000-8000-000000000001','@schema':{type:'string',format:'uuid',nullable:false}}
          #swagger.parameters['laneId'] = {in:'path',required:true,description:'Saved Planning Lane UUID, not master Lane.',example:'019a3210-0000-7000-8000-000000000002','@schema':{type:'string',format:'uuid',nullable:false}}
          #swagger.requestBody = {required:true,content:{'application/json':{schema:{$ref:'#/components/schemas/ProductionPlanReportValidateBody'}}}}
          #swagger.responses[200] = {description:'Localized message only after commit.',content:{'application/json':{schema:{$ref:'#/components/schemas/ProductionPlanReportValidateResponse'}}}}
          #swagger.responses[401] = {description:'Authentication required',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[403] = {description:'Internal audience or Validate denied',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[404] = {description:'PLAN_REPORT_NOT_FOUND: missing, non-Processed, or foreign Lane',content:{'application/json':{schema:{$ref:'#/components/schemas/ProductionPlanReportErrorResponse'}}}}
          #swagger.responses[409] = {description:'Stable PLAN_REPORT_* conflict code under agreed precedence',content:{'application/json':{schema:{$ref:'#/components/schemas/ProductionPlanReportErrorResponse'}}}}
          #swagger.responses[422] = {description:'Invalid UUIDs, note or expected count',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[500] = {description:'Inconsistent state or guarded SO release failure; rollback',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
        */
        await validateProductionPlanReportLaneUseCase.execute({
            params: req.params,
            body: req.body,
            actor: res.locals.userActive,
        });
        res.status(200).json({
            message: langHelper.t("DataUpdatedSuccessfully"),
        });
    }
}

export const planningInventoryController = new PlanningInventoryController();
