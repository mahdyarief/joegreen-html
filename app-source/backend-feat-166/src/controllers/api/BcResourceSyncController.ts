import { Request, Response } from "express";
import { langHelper } from "../../helpers/LangHelper";
import { enqueueBcResourceSyncUseCase } from "../../usecases/bcIntegration/resource/EnqueueBcResourceSyncUseCase";
import { getBcResourceSyncStatusUseCase } from "../../usecases/bcIntegration/resource/GetBcResourceSyncStatusUseCase";

/** Resource Sync HTTP surface; queue execution remains behind the owner cutover gate. */
export class BcResourceSyncController {
    /** Accept a sync request and return the queue operation before publication. */
    async handleEnqueue(_req: Request, res: Response) {
        /*
          #swagger.tags = ['BcIntegration']
          #swagger.summary = 'Enqueue full BC Resource sync'
          #swagger.description = 'Requires settings.system_setting.manage. No query or business body; target is server-owned. Accept or reuse a canonical queued/running operation. Enqueue failure is 5xx; unresolved canonical identity after deduplication returns 503 rather than an unrelated run. Future daily occurrence does not block manual sync. 202 is acceptance, not publication success.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.requestBody = {"required":false,"content":{"application/json":{"schema":{"type":"object","nullable":false,"properties":{},"additionalProperties":false,"description":"Empty object or omitted body; no target/selection input.","example":{}}}}}
          #swagger.responses[202] = { description: 'Enqueue full BC Resource sync', content: { 'application/json': { schema: { $ref: '#/components/schemas/BcResourceSyncEnqueueResponse' } } } }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
          #swagger.responses[503] = { description: 'Queue identity is not yet available for a grace-protected run, or the canonical operation could not be resolved after deduplication. An in-flight run is preserved; a deduplicated surplus run is cancelled. No unresolved run is returned as accepted.', content: { 'application/json': { schema: { type: 'object', required: ['message'], properties: { message: { type: 'string', nullable: false, description: 'Localized temporary service failure.', example: 'Service is temporarily unavailable' } } } } } }
        */
        const data = await enqueueBcResourceSyncUseCase.execute({
            triggeredByAccountId: res.locals.userActive.id,
        });
        res.status(202).json({
            message: langHelper.t("DataSavedSuccessfully"),
            data,
        });
    }

    /** Expose queue activity and publication history for the Sync action. */
    async handleStatus(_req: Request, res: Response) {
        /*
          #swagger.tags = ['BcIntegration']
          #swagger.summary = 'Read BC Resource sync operational status'
          #swagger.description = 'Requires settings.system_setting.manage. No query parameters. Actual queued/running and automatic-retry backoff are busy; a future daily occurrence alone is not. counts.delayed may include that future occurrence. FE polls every 5 seconds only while busy. One SELECT reads LastPublishedRunId from the unique target control row without a run JOIN. lastSuccess is null before first publication, otherwise contains runId only and is retained after failure. Attempt/error details remain in Log Center.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.autoQuery = false
          #swagger.autoBody = false
          #swagger.responses[200] = { description: 'Read BC Resource sync operational status', content: { 'application/json': { schema: { $ref: '#/components/schemas/BcResourceSyncStatusResponse' } } } }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const data = await getBcResourceSyncStatusUseCase.execute();
        res.status(200).json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data,
        });
    }
}

export const bcResourceSyncController = new BcResourceSyncController();
