import { Request, Response } from "express";
import { langHelper } from "../../helpers/LangHelper";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import {
    ListPlanningMonitorQuerySchema,
    PlanningEmptyQuerySchema,
    MonitorParamsSchema,
    PlanningMonitorLinesQuerySchema,
} from "../../schemas/ProductionPlanningSchema";
import { listSalesOrderPlanningMonitorsUseCase } from "../../usecases/productionPlanning/ListSalesOrderPlanningMonitorsUseCase";
import { getSalesOrderPlanningMonitorUseCase } from "../../usecases/productionPlanning/GetSalesOrderPlanningMonitorUseCase";
import { listSalesOrderPlanningMonitorLinesUseCase } from "../../usecases/productionPlanning/ListSalesOrderPlanningMonitorLinesUseCase";

/** HTTP adapters for read-only Sales Order Planning Monitor operations. */
export class SalesOrderPlanningMonitorController {
    /** Serve committed planning status by SO using the dedicated Monitor read audience. */
    async handleList(req: Request, res: Response) {
        /*
          #swagger.tags = ['SalesOrderPlanningMonitor']
          #swagger.operationId = 'listSalesOrderPlanningMonitors'
          #swagger.summary = 'listSalesOrderPlanningMonitors'
          #swagger.description = "INTERNAL dedicated Monitor read permission. firstConfirmedAt present plus PANEL membership, regardless of current SO status; no legacy backfill. Three separate live reads count/page/visible-SO aggregate without transaction; temporary count/filter/summary drift accepted. PANEL line counts, not PCS; all Full => FULL, all zero => NOT_PLANNED, mixed => PARTIAL. No per-SO allocation/bundle query. createdAt DESC/id DESC."
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters["page"] = {"in":"query","required":false,"description":"Positive page; safe offset.","example":1,"@schema":{"type":"integer","minimum":1,"maximum":9007199254740991,"default":1,"nullable":false}}
          #swagger.parameters["pageSize"] = {"in":"query","required":false,"description":"Records per page.","example":10,"@schema":{"type":"integer","minimum":1,"maximum":100,"default":10,"nullable":false}}
          #swagger.parameters["search"] = {"in":"query","required":false,"description":"orderCode OR Customer PO contains search.","example":"000101","@schema":{"type":"string","maxLength":150,"nullable":false}}
          #swagger.parameters["companyName"] = {"in":"query","required":false,"description":"Customer company contains search.","example":"Example Construction","@schema":{"type":"string","maxLength":150,"nullable":false}}
          #swagger.parameters["projectName"] = {"in":"query","required":false,"description":"Project name contains search.","example":"Example Project","@schema":{"type":"string","maxLength":150,"nullable":false}}
          #swagger.parameters["planningStatus"] = {"in":"query","required":false,"description":"Whole-SO status; omitted/blank means all.","example":"PARTIAL","@schema":{"type":"string","enum":["NOT_PLANNED","PARTIAL","FULL"],"nullable":false}}
          #swagger.responses[200] = {"description":"Success","content":{"application/json":{"schema":{"$ref":"#/components/schemas/PlanningMonitorListResponse"},"example":{"message":"Data retrieved successfully","data":{"count":1,"records":[{"id":101,"orderCode":"PRJ-2026-0001/2026/11/000101","customerPoNumber":null,"Project":{"id":"019a3210-0000-7000-8000-000000000081","code":"PRJ-2026-0001","name":"Example Project","Customer":{"id":"019a3210-0000-7000-8000-000000000082","company":"Example Construction"}},"panelLineCount":5,"fullLineCount":2,"partialLineCount":2,"notPlannedLineCount":1,"planningStatus":"PARTIAL"}],"page":1,"pageSize":10,"pageNum":1}}}}}
          #swagger.responses[401] = {"description":"HTTP 401","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[403] = {"description":"HTTP 403","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[422] = {"description":"HTTP 422","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[500] = {"description":"HTTP 500","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
        */
        const query = validateAllOrThrow(
            ListPlanningMonitorQuerySchema,
            req.query,
        );
        const data = await listSalesOrderPlanningMonitorsUseCase.execute(
            query,
            res.locals.userActive,
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    /** Serve the whole-SO summary independently of the Detail line filters. */
    async handleOverview(req: Request, res: Response) {
        /*
          #swagger.tags = ['SalesOrderPlanningMonitor']
          #swagger.operationId = 'getSalesOrderPlanningMonitor'
          #swagger.summary = 'getSalesOrderPlanningMonitor'
          #swagger.description = "Eligible SO Overview plus summary of all PANEL lines, independent of Lines filters/page. Two ordinary primary SELECTs without transaction; optional Project/Customer labels do not erase history. Includes current SO status; no firstConfirmedAt display field. Separate from Lines request/snapshot."
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters["id"] = {"in":"path","required":true,"description":"Existing numeric Sales Order ID.","example":101,"@schema":{"type":"integer","minimum":1,"maximum":9007199254740991,"nullable":false}}
          #swagger.responses[200] = {"description":"Success","content":{"application/json":{"schema":{"$ref":"#/components/schemas/PlanningMonitorOverviewResponse"},"example":{"message":"Data retrieved successfully","data":{"id":101,"orderCode":"PRJ-2026-0001/2026/11/000101","customerPoNumber":null,"Project":{"id":"019a3210-0000-7000-8000-000000000081","code":"PRJ-2026-0001","name":"Example Project","Customer":{"id":"019a3210-0000-7000-8000-000000000082","company":"Example Construction"}},"panelLineCount":5,"fullLineCount":2,"partialLineCount":2,"notPlannedLineCount":1,"planningStatus":"PARTIAL","status":"order_confirmed"}}}}}
          #swagger.responses[401] = {"description":"HTTP 401","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[403] = {"description":"HTTP 403","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[422] = {"description":"HTTP 422","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[500] = {"description":"HTTP 500","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[404] = {"description":"HTTP 404","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
        */
        const params = validateAllOrThrow(MonitorParamsSchema, req.params);
        const query = validateAllOrThrow(PlanningEmptyQuerySchema, req.query);
        const data = await getSalesOrderPlanningMonitorUseCase.execute(
            params,
            query,
            res.locals.userActive,
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    /** Serve a bounded PANEL page with snapshot-consistent inline allocations. */
    async handleLines(req: Request, res: Response) {
        /*
          #swagger.tags = ['SalesOrderPlanningMonitor']
          #swagger.operationId = 'listSalesOrderPlanningMonitorLines'
          #swagger.summary = 'listSalesOrderPlanningMonitorLines'
          #swagger.description = "Up to three SELECTs on one primary REPEATABLE READ snapshot: eligible-SO/filtered count, line page, allocation IN batch for <=20 visible IDs. No FOR UPDATE/writes. Embedded Processed SO REGULAR PO Line allocations only; no bundle/master scan. Allocation sum reconciles to qtyProductionPlanned. Max 1000 allocations across response/lookahead 1001; overflow 400 with no partial data. Empty/out-of-range Lines 200; ineligible SO 404. displayOrder ASC/id ASC; Expand All is local. Overview and Lines do not share a snapshot."
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters["id"] = {"in":"path","required":true,"description":"Existing numeric Sales Order ID.","example":101,"@schema":{"type":"integer","minimum":1,"maximum":9007199254740991,"nullable":false}}
          #swagger.parameters["page"] = {"in":"query","required":false,"description":"Positive page; safe offset.","example":1,"@schema":{"type":"integer","minimum":1,"maximum":9007199254740991,"default":1,"nullable":false}}
          #swagger.parameters["pageSize"] = {"in":"query","required":false,"description":"PANEL line page size, not allocation count.","example":10,"@schema":{"type":"integer","minimum":1,"maximum":20,"default":10,"nullable":false}}
          #swagger.parameters["itemCode"] = {"in":"query","required":false,"description":"Saved SO item-code contains search.","example":"PC10064076002250N00","@schema":{"type":"string","maxLength":40,"nullable":false}}
          #swagger.parameters["planningStatus"] = {"in":"query","required":false,"description":"Line status; omitted/blank means all.","example":"PARTIAL","@schema":{"type":"string","enum":["NOT_PLANNED","PARTIAL","FULL"],"nullable":false}}
          #swagger.responses[200] = {"description":"Success","content":{"application/json":{"schema":{"$ref":"#/components/schemas/PlanningMonitorLinesResponse"},"example":{"message":"Data retrieved successfully","data":{"count":1,"records":[{"id":"019a3210-0000-7000-8000-000000000091","displayOrder":1,"snapProductCode":"PANEL-A","snapProductName":"Panel A","itemCode":"PC10064076002250N00","lengthMm":2250,"quantity":100,"qtyProductionPlanned":50,"qtyRemainingToPlan":50,"planningStatus":"PARTIAL","allocations":[{"id":"019a3210-0000-7000-8000-000000000061","planningId":"019a3210-0000-7000-8000-000000000001","planningCode":"PP-2611-00001","bcProdOrderNo":null,"yardCode":"M1","laneCode":"M1-01","allocatedQty":25},{"id":"019a3210-0000-7000-8000-000000000062","planningId":"019a3210-0000-7000-8000-000000000009","planningCode":"PP-2611-00002","bcProdOrderNo":null,"yardCode":"M2","laneCode":"M2-01","allocatedQty":25}]}],"page":1,"pageSize":10,"pageNum":1}}}}}
          #swagger.responses[401] = {"description":"HTTP 401","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[403] = {"description":"HTTP 403","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[422] = {"description":"HTTP 422","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[500] = {"description":"HTTP 500","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[400] = {"description":"Business validation or supported bound exceeded","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[404] = {"description":"HTTP 404","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
        */
        const params = validateAllOrThrow(MonitorParamsSchema, req.params);
        const query = validateAllOrThrow(
            PlanningMonitorLinesQuerySchema,
            req.query,
        );
        const data = await listSalesOrderPlanningMonitorLinesUseCase.execute(
            params,
            query,
            res.locals.userActive,
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }
}
export const salesOrderPlanningMonitorController =
    new SalesOrderPlanningMonitorController();
