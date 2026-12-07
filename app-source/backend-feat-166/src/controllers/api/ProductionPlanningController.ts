import { getProductionPlanningUseCase } from "../../usecases/productionPlanning/GetProductionPlanningUseCase";
import { listProductionPlanningBundlesUseCase } from "../../usecases/productionPlanning/ListProductionPlanningBundlesUseCase";
import { getProductionPlanningEditDataUseCase } from "../../usecases/productionPlanning/GetProductionPlanningEditDataUseCase";
import {
    listPlanningYardsUseCase,
    getPlanningYardLanesUseCase,
    listPlanningHistoricalYardsUseCase,
} from "../../usecases/productionPlanning/PlanningYardReads";
import { listProductionPlanningsUseCase } from "../../usecases/productionPlanning/ListProductionPlanningsUseCase";
import { createProductionPlanningUseCase } from "../../usecases/productionPlanning/CreateProductionPlanningUseCase";
import { deleteProductionPlanningUseCase } from "../../usecases/productionPlanning/DeleteProductionPlanningUseCase";
import { Request, Response } from "express";
import { langHelper } from "../../helpers/LangHelper";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { validationError } from "../../helpers/ErrorHelper";
import {
    PlanningYardsQuerySchema,
    PlanningEmptyQuerySchema,
    PlanningParamsSchema,
    PlanningHistoricalYardsQuerySchema,
    ListProductionPlanningsQuerySchema,
    CreateProductionPlanningSchema,
    PlanningBundlesQuerySchema,
    UpdateProductionPlanningSchema,
    DeleteProductionPlanningQuerySchema,
    PlanningProcessHeadersSchema,
} from "../../schemas/ProductionPlanningSchema";
import { updateProductionPlanningUseCase } from "../../usecases/productionPlanning/UpdateProductionPlanningUseCase";
import { listPlanningSalesOrderCandidatesUseCase } from "../../usecases/productionPlanning/ListPlanningSalesOrderCandidatesUseCase";

/** HTTP adapters for the real local planning module. */
export class ProductionPlanningController {
    async handleSalesOrderCandidates(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductionPlanning']
          #swagger.operationId = 'listPlanningSalesOrderCandidates'
          #swagger.summary = 'List Sales Order candidates for real planning'
          #swagger.description = 'Authenticated INTERNAL supporting read without Monitor permission. Confirmed SOs with positive remaining PANEL quantity; NORMAL deliveryStartDate <= productionDueDate, URGENT >. Three independent primary reads; aggregate visible SOs only. No reservations/cache/writes. Concurrent changes may shorten a page or change count. createdAt DESC/id DESC. Counts are PANEL lines, not PCS.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters['productionDueDate'] = {in:'query',required:true,description:'Selected production date, date-only without timezone conversion.',example:'2026-11-24','@schema':{type:'string',format:'date',nullable:false}}
          #swagger.parameters['selectionMode'] = {in:'query',required:true,description:'Delivery date partition.',example:'NORMAL','@schema':{type:'string',enum:['NORMAL','URGENT'],nullable:false}}
          #swagger.parameters['search'] = {in:'query',required:false,description:'Order code or Customer PO contains; trimmed, blank omitted.',example:'PO-001','@schema':{type:'string',maxLength:150,nullable:false}}
          #swagger.parameters['page'] = {in:'query',required:false,description:'Positive integer page with safe offset.',example:1,'@schema':{type:'integer',minimum:1,maximum:9007199254740991,default:1,nullable:false}}
          #swagger.parameters['pageSize'] = {in:'query',required:false,description:'Maximum headers in one page.',example:10,'@schema':{type:'integer',minimum:1,maximum:100,default:10,nullable:false}}
          #swagger.responses[200] = {description:'Paginated candidates; an out-of-range page retains matching count.',content:{'application/json':{schema:{$ref:'#/components/schemas/PlanningSalesOrderCandidatesResponse'}}}}
          #swagger.responses[401] = {description:'Authentication required',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[403] = {description:'External account denied',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[422] = {description:'Localized query validation failure',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
          #swagger.responses[500] = {description:'Unexpected error or inconsistent counters',content:{'application/json':{schema:{$ref:'#/components/schemas/RealPlanningErrorResponse'}}}}
        */
        const data = await listPlanningSalesOrderCandidatesUseCase.execute(
            req.query,
            res.locals.userActive,
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }
    /** Serve form Yard choices using the authenticated internal audience. */
    async handleYards(req: Request, res: Response) {
        /*
          #swagger.tags = ['Dropdown']
          #swagger.operationId = 'listPlanningYards'
          #swagger.summary = 'listPlanningYards'
          #swagger.description = "INTERNAL dropdown, no extra master/planning permission. ACTIVE configured Yard with availableLaneCount > 0; unready unused Lanes do not disable the Yard. One bounded SELECT; not a reservation."
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters["search"] = {"in":"query","required":false,"description":"Trimmed contains search; blank omitted.","example":"M1","@schema":{"type":"string","maxLength":150,"nullable":false}}
          #swagger.parameters["pageSize"] = {"in":"query","required":false,"description":"Uses DROPDOWN_DEFAULT_PAGE_SIZE/MAX_PAGE_SIZE configuration; examples default to 100.","example":100,"@schema":{"type":"integer","minimum":1,"default":100,"maximum":100,"nullable":false}}
          #swagger.responses[200] = {"description":"Success","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningYardsResponse"},"example":{"message":"Data retrieved successfully","data":[{"id":"019a3210-0000-7000-8000-000000000002","code":"M1","name":"Main Yard"}]}}}}
          #swagger.responses[401] = {"description":"HTTP 401","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[403] = {"description":"HTTP 403","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[422] = {"description":"HTTP 422","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[500] = {"description":"HTTP 500","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
        */
        const query = validateAllOrThrow(PlanningYardsQuerySchema, req.query);
        const data = await listPlanningYardsUseCase.execute(
            query,
            res.locals.userActive,
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    /** Serve current Lane readiness for a selected Yard without reserving capacity. */
    async handleLanes(req: Request, res: Response) {
        /*
          #swagger.tags = ['Dropdown']
          #swagger.operationId = 'getPlanningYardLanes'
          #swagger.summary = 'getPlanningYardLanes'
          #swagger.description = "INTERNAL dropdown. id is YardConfigurationId. Available CONFIGURED/NEW/NEEDS_CONFIGURATION options; MISSING omitted. Unready choices have null capacityMm and localized disabledReason; CONFIGURED capacity is integer mm. At most 1000 options; inactive/overflow 400, active zero available returns lanes []."
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters["id"] = {"in":"path","required":true,"description":"Saved configuration/planning UUID, never a Yard Candidate UUID.","example":"019a3210-0000-7000-8000-000000000001","@schema":{"type":"string","format":"uuid","nullable":false}}
          #swagger.responses[200] = {"description":"Success","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningLaneOptionsResponse"},"example":{"message":"Data retrieved successfully","data":{"YardConfigurationId":"019a3210-0000-7000-8000-000000000002","code":"M1","name":"Main Yard","lanes":[{"BcResourceId":"019a3210-0000-7000-8000-000000000003","no":"M1-01","name":"Lane 01","laneStatus":"CONFIGURED","capacityMm":100000,"disabledReason":null}]}}}}}
          #swagger.responses[401] = {"description":"HTTP 401","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[403] = {"description":"HTTP 403","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[422] = {"description":"HTTP 422","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[500] = {"description":"HTTP 500","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[400] = {"description":"Business validation or supported bound exceeded","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[404] = {"description":"HTTP 404","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
        */
        const params = validateAllOrThrow(PlanningParamsSchema, req.params);
        const query = validateAllOrThrow(PlanningEmptyQuerySchema, req.query);
        const data = await getPlanningYardLanesUseCase.execute(
            params,
            query,
            res.locals.userActive,
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    /** Serve historical List filters independently of current form Yard eligibility. */
    async handleHistoricalYards(req: Request, res: Response) {
        /*
          #swagger.tags = ['Dropdown']
          #swagger.operationId = 'listPlanningHistoricalYards'
          #swagger.summary = 'listPlanningHistoricalYards'
          #swagger.description = "INTERNAL historical List filter, no extra master permission. Only configurations referenced by visible planning, including Inactive/zero available. Bounded code ASC/id ASC; data is an array, not paginated."
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters["search"] = {"in":"query","required":false,"description":"Historical referenced Yard-code contains search.","example":"M1","@schema":{"type":"string","maxLength":20,"nullable":false}}
          #swagger.parameters["pageSize"] = {"in":"query","required":false,"description":"Configured dropdown size; defaults/max examples 100.","example":100,"@schema":{"type":"integer","minimum":1,"default":100,"maximum":100,"nullable":false}}
          #swagger.responses[200] = {"description":"Success","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningHistoricalYardsResponse"},"example":{"message":"Data retrieved successfully","data":[{"id":"019a3210-0000-7000-8000-000000000002","code":"M1"}]}}}}
          #swagger.responses[401] = {"description":"HTTP 401","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[403] = {"description":"HTTP 403","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[422] = {"description":"HTTP 422","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[500] = {"description":"HTTP 500","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
        */
        const query = validateAllOrThrow(
            PlanningHistoricalYardsQuerySchema,
            req.query,
        );
        const data = await listPlanningHistoricalYardsUseCase.execute(
            query,
            res.locals.userActive,
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    /** Return paginated saved summaries and lifecycle-aware row actions. */
    async handleList(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductionPlanning']
          #swagger.operationId = 'listProductionPlannings'
          #swagger.summary = 'listProductionPlannings'
          #swagger.description = "Two ordinary primary reads; count/page may differ during writes. Filters applied before pagination; SO/item search uses EXISTS. createdAt DESC/id DESC. Empty/out-of-range pages are 200. BE action flags are UI hints; no operational dummy status."
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters["page"] = {"in":"query","required":false,"description":"Positive page; safe offset.","example":1,"@schema":{"type":"integer","minimum":1,"maximum":9007199254740991,"default":1,"nullable":false}}
          #swagger.parameters["pageSize"] = {"in":"query","required":false,"description":"Records per page.","example":10,"@schema":{"type":"integer","minimum":1,"maximum":100,"default":10,"nullable":false}}
          #swagger.parameters["search"] = {"in":"query","required":false,"description":"Trimmed contains search; blank omitted.","example":"PP-2611","@schema":{"type":"string","maxLength":150,"nullable":false}}
          #swagger.parameters["itemCode"] = {"in":"query","required":false,"description":"Source item-code snapshot contains search.","example":"PC10064076002250N00","@schema":{"type":"string","maxLength":40,"nullable":false}}
          #swagger.parameters["YardConfigurationId"] = {"in":"query","required":false,"description":"Exact saved configuration UUID.","example":"019a3210-0000-7000-8000-000000000002","@schema":{"type":"string","format":"uuid","nullable":false}}
          #swagger.parameters["sourceCategory"] = {"in":"query","required":false,"description":"Omit for all.","example":"SALES_ORDER_ONLY","@schema":{"type":"string","enum":["SALES_ORDER_ONLY","SALES_ORDER_CUSTOM","WITHOUT_SALES_ORDER"],"nullable":false}}
          #swagger.parameters["status"] = {"in":"query","required":false,"description":"Omit for all.","example":"DRAFT","@schema":{"type":"string","enum":["DRAFT","PROCESSED"],"nullable":false}}
          #swagger.responses[200] = {"description":"Success","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningListResponse"},"example":{"message":"Data retrieved successfully","data":{"count":1,"records":[{"id":"019a3210-0000-7000-8000-000000000001","code":"PP-2611-00001","status":"DRAFT","version":3,"productionDueDate":"2026-11-25","sourceCategory":"WITHOUT_SALES_ORDER","salesOrderCount":0,"yardCode":"M1","laneCount":1,"totalPcs":8,"totalBundles":2,"concreteVolumeM3":"0.456000","volumeState":"COMPLETE","CreatedByAccount":{"id":"019a3210-0000-7000-8000-000000000083","fullName":"Production Admin"},"permissions":{"canEdit":false,"canDelete":false}}],"page":1,"pageSize":10,"pageNum":1}}}}}
          #swagger.responses[401] = {"description":"HTTP 401","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[403] = {"description":"HTTP 403","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[422] = {"description":"HTTP 422","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[500] = {"description":"HTTP 500","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
        */
        const query = validateAllOrThrow(
            ListProductionPlanningsQuerySchema,
            req.query,
        );
        const data = await listProductionPlanningsUseCase.execute(
            query,
            res.locals.userActive,
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    /** Pass validated Save/Process input and trusted actor context to the atomic writer. */
    async handleCreate(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductionPlanning']
          #swagger.operationId = 'createProductionPlanning'
          #swagger.summary = 'createProductionPlanning'
          #swagger.description = "One complete DRAFT or direct PROCESSED input. sourceKey is request-local; SO uses OrderItemId only. <=100 sources/100 used Lanes/1000 physical bundles including Extra. Draft reserves no SO PCS and has null bundle codes. Process validates authoritative remaining/Yard/group/capacity/complete confirmed volume, then commits graph/codes/SO counter/status atomically. No QR/stock/BC operation. Process requires Idempotency-Key UUID; unchanged committed replay returns original 201 result before mutable guards; different operation under the key is 409. Keep original input/key after timeout."
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters["Idempotency-Key"] = {"in":"header","required":false,"description":"Required for PROCESSED; optional for DRAFT. One UUID per operation. Retain original request and key until outcome is known; not a body field.","example":"019a3210-0000-4000-8000-000000000099","@schema":{"type":"string","format":"uuid","nullable":false}}
          #swagger.requestBody = {"required":true,"description":"Complete planning form; authoritative data is resolved by BE. Conditional Process header is documented separately.","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningCreateInput"},"example":{"status":"DRAFT","productionDueDate":"2026-11-25","YardConfigurationId":"019a3210-0000-7000-8000-000000000002","sources":[{"sourceKey":"input-1","sourceType":"WITHOUT_SO","ProductMasterId":"019a3210-0000-7000-8000-000000000021","lengthMm":2250,"plannedQty":8}],"lanes":[{"BcResourceId":"019a3210-0000-7000-8000-000000000003","bundles":[{"sourceKey":"input-1","piecesCount":4},{"sourceKey":"input-1","piecesCount":4}]}]}}}}
          #swagger.responses[201] = {"description":"Created; committed replay returns the original result","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningMutationResponse"},"example":{"message":"Data created successfully","data":{"id":"019a3210-0000-7000-8000-000000000001","code":"PP-2611-00001","status":"DRAFT","version":1}}}}}
          #swagger.responses[401] = {"description":"HTTP 401","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[403] = {"description":"HTTP 403","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[422] = {"description":"HTTP 422","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[500] = {"description":"HTTP 500","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[400] = {"description":"Business validation or supported bound exceeded","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[404] = {"description":"HTTP 404","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[409] = {"description":"State/version/remaining/idempotency conflict; use stable code","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
        */
        const body = validateAllOrThrow(
            CreateProductionPlanningSchema,
            req.body,
        );
        const headers = validateAllOrThrow(
            PlanningProcessHeadersSchema,
            req.headers,
        );
        if (body.status === "PROCESSED" && !headers["idempotency-key"]) {
            const message = langHelper.t("PlanningProcessKeyRequired");
            throw validationError(message, [
                { path: "headers.idempotency-key", message },
            ]);
        }
        const data = await createProductionPlanningUseCase.execute({
            body,
            headers,
            actorId: res.locals.userActive.id,
            actor: res.locals.userActive,
        });
        res.status(201).json({
            message: langHelper.t("DataCreatedSuccessfully"),
            data,
        });
    }

    /** Return saved Detail projections; individual bundles have their own paginated reader. */
    async handleDetail(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductionPlanning']
          #swagger.operationId = 'getProductionPlanning'
          #swagger.summary = 'getProductionPlanning'
          #swagger.description = "Saved header/sources/lanes/pos/poLines only; no physical bundles, key/hash or live technical refresh. Five bounded primary reads including final version/status check, no read transaction. Missing optional labels remain null; changed graph 409, absent/deleted 404."
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters["id"] = {"in":"path","required":true,"description":"Saved configuration/planning UUID, never a Yard Candidate UUID.","example":"019a3210-0000-7000-8000-000000000001","@schema":{"type":"string","format":"uuid","nullable":false}}
          #swagger.responses[200] = {"description":"Success","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningDetailResponse"},"example":{"message":"Data retrieved successfully","data":{"id":"019a3210-0000-7000-8000-000000000001","code":"PP-2611-00001","status":"DRAFT","version":3,"productionDueDate":"2026-11-25","sourceCategory":"WITHOUT_SALES_ORDER","salesOrderCount":0,"yardCode":"M1","laneCount":1,"totalPcs":8,"totalBundles":2,"concreteVolumeM3":"0.456000","volumeState":"COMPLETE","CreatedByAccount":{"id":"019a3210-0000-7000-8000-000000000083","fullName":"Production Admin"},"permissions":{"canEdit":false,"canDelete":false},"YardConfigurationId":"019a3210-0000-7000-8000-000000000002","yardName":"Main Yard","totalLengthMm":18000,"createdAt":"2026-11-22T01:00:00Z","updatedAt":null,"processedAt":null,"ProcessedByAccount":null,"sources":[{"id":"019a3210-0000-7000-8000-000000000011","sourceType":"WITHOUT_SO","OrderId":null,"OrderItemId":null,"ProductMasterId":"019a3210-0000-7000-8000-000000000021","productCodeSnapshot":"PANEL-A","itemCodeSnapshot":"PC10064076002250N00","productNameSnapshot":"Panel A","lengthMm":2250,"plannedQty":8,"thicknessMm":100,"diameterMm":64,"minPcsPerBundle":4,"maxPcsPerBundle":6,"widthMm":760,"dryWeightPerM2":"79.00","densityUsedKgPerM3":2370,"isDensityEstimated":false,"concreteVolumeM3":"0.456000","orderCode":null,"customerPoNumber":null,"displayOrder":null,"Project":null,"Customer":null}],"lanes":[{"id":"019a3210-0000-7000-8000-000000000041","BcResourceId":"019a3210-0000-7000-8000-000000000003","laneCode":"M1-01","capacityMm":100000,"usedMm":18000,"balanceMm":82000}],"pos":[{"id":"019a3210-0000-7000-8000-000000000051","poType":"REGULAR","ProductionPlanningLaneId":"019a3210-0000-7000-8000-000000000041","bcProdOrderNo":null,"bcProductionOrderCreateStatus":null}],"poLines":[{"id":"019a3210-0000-7000-8000-000000000061","ProductionPlanningPoId":"019a3210-0000-7000-8000-000000000051","ProductionPlanningSourceId":"019a3210-0000-7000-8000-000000000011","ProductionPlanningLaneId":"019a3210-0000-7000-8000-000000000041","allocatedQty":8,"bundleCount":2}]}}}}}
          #swagger.responses[401] = {"description":"HTTP 401","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[403] = {"description":"HTTP 403","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[422] = {"description":"HTTP 422","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[500] = {"description":"HTTP 500","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[404] = {"description":"HTTP 404","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[409] = {"description":"State/version/remaining/idempotency conflict; use stable code","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
        */
        const params = validateAllOrThrow(PlanningParamsSchema, req.params);
        const query = validateAllOrThrow(PlanningEmptyQuerySchema, req.query);
        const data = await getProductionPlanningUseCase.execute(
            params,
            query,
            res.locals.userActive,
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    /** Return a minimal bundle page tied to the caller's Detail revision. */
    async handleBundles(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductionPlanning']
          #swagger.operationId = 'listProductionPlanningBundles'
          #swagger.summary = 'listProductionPlanningBundles'
          #swagger.description = "Always paginated, no all mode. Minimal four-field rows enriched by matching-version Detail maps. Three SELECTs unfiltered/four filtered, including final version check; no read transaction. bundleCode is null in Draft. No QR image/status. order bundleCode ASC/id ASC."
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters["id"] = {"in":"path","required":true,"description":"Saved configuration/planning UUID, never a Yard Candidate UUID.","example":"019a3210-0000-7000-8000-000000000001","@schema":{"type":"string","format":"uuid","nullable":false}}
          #swagger.parameters["page"] = {"in":"query","required":false,"description":"Positive page; safe offset.","example":1,"@schema":{"type":"integer","minimum":1,"maximum":9007199254740991,"default":1,"nullable":false}}
          #swagger.parameters["pageSize"] = {"in":"query","required":false,"description":"Records per page.","example":10,"@schema":{"type":"integer","minimum":1,"maximum":100,"default":10,"nullable":false}}
          #swagger.parameters["version"] = {"in":"query","required":true,"description":"Required Detail revision; mismatch 409.","example":3,"@schema":{"type":"integer","minimum":1,"maximum":4294967295,"nullable":false}}
          #swagger.parameters["search"] = {"in":"query","required":false,"description":"Bundle code, source item-code, SO orderCode or nullable BC PO number contains search.","example":"PP-2611","@schema":{"type":"string","maxLength":150,"nullable":false}}
          #swagger.parameters["sourceType"] = {"in":"query","required":false,"description":"Omit for all types.","example":"SO","@schema":{"type":"string","enum":["SO","WITHOUT_SO","EXTRA"],"nullable":false}}
          #swagger.responses[200] = {"description":"Success","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningBundlePageResponse"},"example":{"message":"Data retrieved successfully","data":{"count":1,"records":[{"id":"019a3210-0000-7000-8000-000000000071","ProductionPlanningPoLineId":"019a3210-0000-7000-8000-000000000061","bundleCode":null,"piecesCount":4}],"page":1,"pageSize":10,"pageNum":1,"version":3}}}}}
          #swagger.responses[401] = {"description":"HTTP 401","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[403] = {"description":"HTTP 403","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[422] = {"description":"HTTP 422","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[500] = {"description":"HTTP 500","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[404] = {"description":"HTTP 404","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[409] = {"description":"State/version/remaining/idempotency conflict; use stable code","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
        */
        const params = validateAllOrThrow(PlanningParamsSchema, req.params);
        const query = validateAllOrThrow(PlanningBundlesQuerySchema, req.query);
        const data = await listProductionPlanningBundlesUseCase.execute(
            params,
            query,
            res.locals.userActive,
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    /** Return Draft hydration and current-data issues for an explicit user Reset decision. */
    async handleEditData(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductionPlanning']
          #swagger.operationId = 'getProductionPlanningEditData'
          #swagger.summary = 'getProductionPlanningEditData'
          #swagger.description = "DRAFT only. Five bounded ordinary primary reads with final version/status check; no query version required. Preserves saved sources/compact bundleGroups; batches current source and selected Lane facts. User-correctable issues return 200 with localized paths/requiresReset, not silent recalculation. Partial volume alone does not require Reset; blocks Process only. NOT_DRAFT/CHANGED 409 categories distinguish Detail from explicit reload. No write/reservation."
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters["id"] = {"in":"path","required":true,"description":"Saved configuration/planning UUID, never a Yard Candidate UUID.","example":"019a3210-0000-7000-8000-000000000001","@schema":{"type":"string","format":"uuid","nullable":false}}
          #swagger.responses[200] = {"description":"Success","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningEditResponse"},"example":{"message":"Data retrieved successfully","data":{"draft":{"id":"019a3210-0000-7000-8000-000000000001","code":"PP-2611-00001","version":3,"productionDueDate":"2026-11-25","YardConfigurationId":"019a3210-0000-7000-8000-000000000002","sources":[{"id":"019a3210-0000-7000-8000-000000000011","sourceType":"WITHOUT_SO","OrderId":null,"OrderItemId":null,"ProductMasterId":"019a3210-0000-7000-8000-000000000021","productCodeSnapshot":"PANEL-A","itemCodeSnapshot":"PC10064076002250N00","productNameSnapshot":"Panel A","lengthMm":2250,"plannedQty":8,"thicknessMm":100,"diameterMm":64,"minPcsPerBundle":4,"maxPcsPerBundle":6,"widthMm":760,"dryWeightPerM2":"79.00","densityUsedKgPerM3":2370,"isDensityEstimated":false,"concreteVolumeM3":"0.456000","orderCode":null,"customerPoNumber":null,"displayOrder":null,"Project":null,"Customer":null}],"lanes":[{"id":"019a3210-0000-7000-8000-000000000041","BcResourceId":"019a3210-0000-7000-8000-000000000003","laneCode":"M1-01","capacityMm":100000}],"bundleGroups":[{"ProductionPlanningSourceId":"019a3210-0000-7000-8000-000000000011","ProductionPlanningLaneId":"019a3210-0000-7000-8000-000000000041","piecesCount":4,"bundleCount":2}]},"current":{"sources":[{"ProductionPlanningSourceId":"019a3210-0000-7000-8000-000000000011","ProductMasterId":"019a3210-0000-7000-8000-000000000021","itemCode":"PC10064076002250N00","lengthMm":2250,"quantity":null,"qtyProductionPlanned":null,"qtyRemainingToPlan":null,"thicknessMm":100,"diameterMm":64,"panelType":"XS","minPcsPerBundle":4,"maxPcsPerBundle":6,"minLengthMm":1,"maxLengthMm":9999,"lengthStepMm":1,"widthMm":760,"dryWeightPerM2":"79.00","concreteDensityKgPerM3":2370,"densityUsedKgPerM3":2370,"isDensityEstimated":false,"concreteVolumeM3":"0.456000"}],"yard":{"id":"019a3210-0000-7000-8000-000000000002","name":"Main Yard","status":"ACTIVE"},"lanes":[{"ProductionPlanningLaneId":"019a3210-0000-7000-8000-000000000041","laneStatus":"CONFIGURED","capacityMm":100000}],"volumeState":"COMPLETE","concreteVolumeM3":"0.456000"},"validation":{"requiresReset":false,"issues":[]}}}}}}
          #swagger.responses[401] = {"description":"HTTP 401","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[403] = {"description":"HTTP 403","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[422] = {"description":"HTTP 422","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[500] = {"description":"HTTP 500","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[404] = {"description":"HTTP 404","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[409] = {"description":"State/version/remaining/idempotency conflict; use stable code","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
        */
        const params = validateAllOrThrow(PlanningParamsSchema, req.params);
        const query = validateAllOrThrow(PlanningEmptyQuerySchema, req.query);
        const data = await getProductionPlanningEditDataUseCase.execute(
            params,
            query,
            res.locals.userActive,
        );
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    /** Submit a full Draft replacement or Process with expected version and replay headers. */
    async handleUpdate(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductionPlanning']
          #swagger.operationId = 'updateProductionPlanning'
          #swagger.summary = 'updateProductionPlanning'
          #swagger.description = "Full form replacement, not sparse PATCH. One DRAFT Save/Process endpoint; expected version required and successful existing-Draft mutation increments version. Preserve header code/creator. Same accepted graph skips child replacement; changed graph bulk-replaces owned detail atomically. Process key/hash includes action/target/original submitted version/normalized content; replay is resolved before new-operation stale/non-Draft/remaining checks and returns original 200. Different content/target/action key reuse conflicts. No Processed edit/delete/cancel; resolve timeout before edited resubmission."
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters["id"] = {"in":"path","required":true,"description":"Saved configuration/planning UUID, never a Yard Candidate UUID.","example":"019a3210-0000-7000-8000-000000000001","@schema":{"type":"string","format":"uuid","nullable":false}}
          #swagger.parameters["Idempotency-Key"] = {"in":"header","required":false,"description":"Required for PROCESSED; optional for DRAFT. One UUID per operation. Retain original request and key until outcome is known; not a body field.","example":"019a3210-0000-4000-8000-000000000099","@schema":{"type":"string","format":"uuid","nullable":false}}
          #swagger.requestBody = {"required":true,"description":"Complete planning form; authoritative data is resolved by BE. Conditional Process header is documented separately.","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningUpdateInput"},"example":{"status":"DRAFT","productionDueDate":"2026-11-25","YardConfigurationId":"019a3210-0000-7000-8000-000000000002","sources":[{"sourceKey":"input-1","sourceType":"WITHOUT_SO","ProductMasterId":"019a3210-0000-7000-8000-000000000021","lengthMm":2250,"plannedQty":8}],"lanes":[{"BcResourceId":"019a3210-0000-7000-8000-000000000003","bundles":[{"sourceKey":"input-1","piecesCount":4},{"sourceKey":"input-1","piecesCount":4}]}],"version":3}}}}
          #swagger.responses[200] = {"description":"Updated; committed replay returns original version/status","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningMutationResponse"},"example":{"message":"Data updated successfully","data":{"id":"019a3210-0000-7000-8000-000000000001","code":"PP-2611-00001","status":"DRAFT","version":4}}}}}
          #swagger.responses[401] = {"description":"HTTP 401","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[403] = {"description":"HTTP 403","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[422] = {"description":"HTTP 422","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[500] = {"description":"HTTP 500","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[400] = {"description":"Business validation or supported bound exceeded","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[404] = {"description":"HTTP 404","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[409] = {"description":"State/version/remaining/idempotency conflict; use stable code","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
        */
        const params = validateAllOrThrow(PlanningParamsSchema, req.params);
        const body = validateAllOrThrow(
            UpdateProductionPlanningSchema,
            req.body,
        );
        const headers = validateAllOrThrow(
            PlanningProcessHeadersSchema,
            req.headers,
        );
        if (body.status === "PROCESSED" && !headers["idempotency-key"]) {
            const message = langHelper.t("PlanningProcessKeyRequired");
            throw validationError(message, [
                { path: "headers.idempotency-key", message },
            ]);
        }
        const data = await updateProductionPlanningUseCase.execute({
            params,
            body,
            headers,
            actor: res.locals.userActive,
        });
        res.status(200).json({
            message: langHelper.t("DataUpdatedSuccessfully"),
            data,
        });
    }

    /** Delete the requested Draft revision and return the existing message-only success envelope. */
    async handleDelete(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductionPlanning']
          #swagger.operationId = 'deleteProductionPlanning'
          #swagger.summary = 'deleteProductionPlanning'
          #swagger.description = "Lock/version-check DRAFT then child-first bulk hard delete atomically. No master deletion, SO counter change or current-master eligibility check; invalid Draft can be deleted. Processed/stale version 409; absent/retry after committed delete 404. No idempotency key/body; never silently replace version and retry."
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters["id"] = {"in":"path","required":true,"description":"Saved configuration/planning UUID, never a Yard Candidate UUID.","example":"019a3210-0000-7000-8000-000000000001","@schema":{"type":"string","format":"uuid","nullable":false}}
          #swagger.parameters["version"] = {"in":"query","required":true,"description":"Expected Draft version from List/Detail.","example":3,"@schema":{"type":"integer","minimum":1,"maximum":4294967295,"nullable":false}}
          #swagger.responses[200] = {"description":"Success","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningDeleteResponse"},"example":{"message":"Data deleted successfully"}}}}
          #swagger.responses[401] = {"description":"HTTP 401","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[403] = {"description":"HTTP 403","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[422] = {"description":"HTTP 422","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[500] = {"description":"HTTP 500","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[404] = {"description":"HTTP 404","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
          #swagger.responses[409] = {"description":"State/version/remaining/idempotency conflict; use stable code","content":{"application/json":{"schema":{"$ref":"#/components/schemas/RealPlanningErrorResponse"}}}}
        */
        const params = validateAllOrThrow(PlanningParamsSchema, req.params);
        const query = validateAllOrThrow(
            DeleteProductionPlanningQuerySchema,
            req.query,
        );
        await deleteProductionPlanningUseCase.execute(
            params,
            query,
            res.locals.userActive,
        );
        res.status(200).json({
            message: langHelper.t("DataDeletedSuccessfully"),
        });
    }
}
export const productionPlanningController = new ProductionPlanningController();
