# app/sdk/api/notification-api.ts

- NotificationApiAxiosParamCreator · function · L44-L170 — NotificationApiAxiosParamCreator = function (configuration?: Configuration)
- NotificationApiFp · function · L176-L220 — NotificationApiFp = function(configuration?: Configuration)
- v1NotificationsMeGet · method · L188-L193 — async v1NotificationsMeGet(page?: number, pageSize?: number, status?: string, options?: RawAxiosRequestConfig): Promise<(axios?: AxiosInstance, basePath?: string) => AxiosPromise<V1NotificationsMeGet200Response>>
- v1NotificationsReadPatch · method · L201-L206 — async v1NotificationsReadPatch(v1NotificationsReadPatchRequest: V1NotificationsReadPatchRequest, options?: RawAxiosRequestConfig): Promise<(axios?: AxiosInstance, basePath?: string) => AxiosPromise<V1NoteIdPut200Response>>
- v1NotificationsUnreadCountGet · method · L213-L218 — async v1NotificationsUnreadCountGet(options?: RawAxiosRequestConfig): Promise<(axios?: AxiosInstance, basePath?: string) => AxiosPromise<V1NotificationsUnreadCountGet200Response>>
- NotificationApiFactory · function · L226-L259 — NotificationApiFactory = function (configuration?: Configuration, basePath?: string, axios?: AxiosInstance)
- v1NotificationsMeGet · method · L236-L238 — v1NotificationsMeGet(requestParameters: NotificationApiV1NotificationsMeGetRequest = {}, options?: RawAxiosRequestConfig): AxiosPromise<V1NotificationsMeGet200Response>
- v1NotificationsReadPatch · method · L246-L248 — v1NotificationsReadPatch(requestParameters: NotificationApiV1NotificationsReadPatchRequest, options?: RawAxiosRequestConfig): AxiosPromise<V1NoteIdPut200Response>
- v1NotificationsUnreadCountGet · method · L255-L257 — v1NotificationsUnreadCountGet(options?: RawAxiosRequestConfig): AxiosPromise<V1NotificationsUnreadCountGet200Response>
- NotificationApiV1NotificationsMeGetRequest · interface · L266-L287 — interface NotificationApiV1NotificationsMeGetRequest
- NotificationApiV1NotificationsReadPatchRequest · interface · L294-L301 — interface NotificationApiV1NotificationsReadPatchRequest
- NotificationApi · class · L309-L344 — class NotificationApi extends BaseAPI
- v1NotificationsMeGet · method · L318-L320 — public v1NotificationsMeGet(requestParameters: NotificationApiV1NotificationsMeGetRequest = {}, options?: RawAxiosRequestConfig)
- v1NotificationsReadPatch · method · L330-L332 — public v1NotificationsReadPatch(requestParameters: NotificationApiV1NotificationsReadPatchRequest, options?: RawAxiosRequestConfig)
- v1NotificationsUnreadCountGet · method · L341-L343 — public v1NotificationsUnreadCountGet(options?: RawAxiosRequestConfig)
