import { Request, Response } from "express";
import { langHelper } from "../../helpers/LangHelper";
import { listYardCandidatesDropdownUseCase } from "../../usecases/dropdown/ListYardCandidatesDropdownUseCase";
import { listYardCandidateLanesDropdownUseCase } from "../../usecases/dropdown/ListYardCandidateLanesDropdownUseCase";
import { listYardConfigurationsUseCase } from "../../usecases/yardConfiguration/ListYardConfigurationsUseCase";
import { getYardConfigurationUseCase } from "../../usecases/yardConfiguration/GetYardConfigurationUseCase";
import { createYardConfigurationUseCase } from "../../usecases/yardConfiguration/CreateYardConfigurationUseCase";
import { updateYardConfigurationUseCase } from "../../usecases/yardConfiguration/UpdateYardConfigurationUseCase";

/** HTTP endpoints for Yard configuration and candidate dropdowns. */
export class YardConfigurationController {
    /** Offer unconfigured candidates for the Create form. */
    async handleCandidates(req: Request, res: Response) {
        /*
          #swagger.tags = ['Dropdown']
          #swagger.summary = 'List available unconfigured Yard candidates'
          #swagger.description = 'Authenticated dropdown. Available candidates without any saved configuration; an Inactive saved configuration also excludes its candidate. Bounded array ordered by code; no count or Lane details.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters['search'] = {"in":"query","required":false,"description":"Trimmed candidate code/suggested-name search.","type":"string","maxLength":150,"nullable":false,"example":"M2"}
          #swagger.parameters['pageSize'] = {"in":"query","required":false,"description":"Configured dropdown default/maximum, currently 100.","type":"integer","minimum":1,"maximum":100,"default":100,"nullable":false,"example":100}
          #swagger.responses[200] = { description: 'List available unconfigured Yard candidates', content: { 'application/json': { schema: { $ref: '#/components/schemas/YardCandidatesResponse' } } } }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const data = await listYardCandidatesDropdownUseCase.execute(req.query);
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    /** Load the full Lane group after a candidate is selected. */
    async handleCandidateLanes(req: Request, res: Response) {
        /*
          #swagger.tags = ['Dropdown']
          #swagger.summary = 'Read complete available Lane group for Create Yard'
          #swagger.description = 'Authenticated dropdown; id is the candidate UUID. Two bounded SELECTs. No pagination or pageSize. Candidate absent 404; configured 409; unavailable or more than 1,000 Lanes 400. Never truncate.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters['id'] = {"in":"path","required":true,"description":"Candidate UUID.","type":"string","nullable":false,"format":"uuid","example":"019a3210-0000-7000-8000-000000000001"}
          #swagger.responses[200] = { description: 'Read complete available Lane group for Create Yard', content: { 'application/json': { schema: { $ref: '#/components/schemas/YardCandidateLanesResponse' } } } }
          #swagger.responses[400] = { $ref: '#/components/responses/400' }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[409] = { description: 'Configuration already exists or the submitted configuration/membership version is stale.', content: { 'application/json': { schema: { $ref: '#/components/schemas/YardErrorResponse' } } } }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const data = await listYardCandidateLanesDropdownUseCase.execute({
            routeParams: req.params,
        });
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    /** Return the requested page with capacity summaries. */
    async handleList(req: Request, res: Response) {
        /*
          #swagger.tags = ['YardConfiguration']
          #swagger.summary = 'List Yard configurations'
          #swagger.description = 'Requires master_data.yard_configuration.read. All saved configurations matching filters, including Inactive and zero available Lanes. Fixed code ASC; page-scoped capacity aggregation. Incomplete total is null.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters['page'] = {"in":"query","required":false,"description":"One-based page.","type":"integer","minimum":1,"default":1,"nullable":false,"example":1}
          #swagger.parameters['pageSize'] = {"in":"query","required":false,"description":"Bounded page size.","type":"integer","minimum":1,"maximum":100,"default":10,"nullable":false,"example":10}
          #swagger.parameters['search'] = {"in":"query","required":false,"description":"Trimmed Yard code or saved name search.","type":"string","maxLength":150,"nullable":false,"example":"M2"}
          #swagger.parameters['status'] = {"in":"query","required":false,"description":"Optional saved business-status filter.","type":"string","enum":["ACTIVE","INACTIVE"],"nullable":false,"example":"ACTIVE"}
          #swagger.responses[200] = { description: 'List Yard configurations', content: { 'application/json': { schema: { $ref: '#/components/schemas/YardConfigurationListResponse' } } } }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const data = await listYardConfigurationsUseCase.execute(req.query);
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    /** Serve the same data to Detail and the Edit form. */
    async handleDetail(req: Request, res: Response) {
        /*
          #swagger.tags = ['YardConfiguration']
          #swagger.summary = 'Get Yard Detail and Edit data'
          #swagger.description = 'Requires master_data.yard_configuration.read. Shared Detail/Edit response, no mode parameter. Complete available-plus-Missing union <=1,000; overflow 400. No writes. New/returning/Missing capacities are null; zero available has capacity 0.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters['id'] = {"in":"path","required":true,"description":"Configuration UUID.","type":"string","nullable":false,"format":"uuid","example":"019a3210-0000-7000-8000-000000000001"}
          #swagger.responses[200] = { description: 'Get Yard Detail and Edit data', content: { 'application/json': { schema: { $ref: '#/components/schemas/YardConfigurationDetailResponse' } } } }
          #swagger.responses[400] = { $ref: '#/components/responses/400' }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const data = await getYardConfigurationUseCase.execute(req.params);
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }

    /** Save the initial configuration and return its ID. */
    async handleCreate(req: Request, res: Response) {
        /*
          #swagger.tags = ['YardConfiguration']
          #swagger.summary = 'Create Yard configuration'
          #swagger.description = 'Requires master_data.yard_configuration.create. Complete available membership and valid capacities required even for Inactive. Unique candidate/configuration guard; stale membership 409. Saves header/children atomically; no planning, QR, stock or BC posting.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.requestBody = {"required":true,"content":{"application/json":{"schema":{"$ref":"#/components/schemas/YardCreateRequest"}}}}
          #swagger.responses[201] = { description: 'Create Yard configuration', content: { 'application/json': { schema: { $ref: '#/components/schemas/YardCreatedResponse' } } } }
          #swagger.responses[400] = { $ref: '#/components/responses/400' }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[409] = { description: 'Configuration already exists or the submitted configuration/membership version is stale.', content: { 'application/json': { schema: { $ref: '#/components/schemas/YardErrorResponse' } } } }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const data = await createYardConfigurationUseCase.execute({
            data: req.body,
            accountId: res.locals.userActive.id,
        });
        res.status(201).json({
            message: langHelper.t("DataCreatedSuccessfully"),
            data,
        });
    }

    /** Save an edit using the versions submitted by the form. */
    async handleUpdate(req: Request, res: Response) {
        /*
          #swagger.tags = ['YardConfiguration']
          #swagger.summary = 'Update Yard configuration'
          #swagger.description = 'Requires master_data.yard_configuration.update. Immutable Yard identity. Revalidate version/membershipVersion and every available Lane; stale Save 409. Retain Missing history, reset its capacity. Zero available permits INACTIVE with []. Combined post-Save history <=1,000. No partial writes.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.parameters['id'] = {"in":"path","required":true,"description":"Configuration UUID.","type":"string","nullable":false,"format":"uuid","example":"019a3210-0000-7000-8000-000000000001"}
          #swagger.requestBody = {"required":true,"content":{"application/json":{"schema":{"$ref":"#/components/schemas/YardUpdateRequest"}}}}
          #swagger.responses[200] = { description: 'Update Yard configuration', content: { 'application/json': { schema: { $ref: '#/components/schemas/YardUpdatedResponse' } } } }
          #swagger.responses[400] = { $ref: '#/components/responses/400' }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[409] = { description: 'Configuration already exists or the submitted configuration/membership version is stale.', content: { 'application/json': { schema: { $ref: '#/components/schemas/YardErrorResponse' } } } }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        await updateYardConfigurationUseCase.execute({
            routeParams: req.params,
            data: req.body,
            accountId: res.locals.userActive.id,
        });
        res.status(200).json({
            message: langHelper.t("DataUpdatedSuccessfully"),
        });
    }
}

export const yardConfigurationController = new YardConfigurationController();
