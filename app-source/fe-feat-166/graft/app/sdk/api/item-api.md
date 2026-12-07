# app/sdk/api/item-api.ts

- ItemApiAxiosParamCreator · function · L40-L140 — ItemApiAxiosParamCreator = function (configuration?: Configuration)
- ItemApiFp · function · L146-L180 — ItemApiFp = function(configuration?: Configuration)
- v1ItemsGet · method · L160-L165 — async v1ItemsGet(page?: number, pageSize?: number, search?: string, category?: string, lowStockOnly?: boolean, options?: RawAxiosRequestConfig): Promise<(axios?: AxiosInstance, basePath?: string) => AxiosPromise<V1ItemsGet200Response>>
- v1ItemsIdGet · method · L173-L178 — async v1ItemsIdGet(id: string, options?: RawAxiosRequestConfig): Promise<(axios?: AxiosInstance, basePath?: string) => AxiosPromise<V1ItemsIdGet200Response>>
- ItemApiFactory · function · L186-L210 — ItemApiFactory = function (configuration?: Configuration, basePath?: string, axios?: AxiosInstance)
- v1ItemsGet · method · L196-L198 — v1ItemsGet(requestParameters: ItemApiV1ItemsGetRequest = {}, options?: RawAxiosRequestConfig): AxiosPromise<V1ItemsGet200Response>
- v1ItemsIdGet · method · L206-L208 — v1ItemsIdGet(requestParameters: ItemApiV1ItemsIdGetRequest, options?: RawAxiosRequestConfig): AxiosPromise<V1ItemsIdGet200Response>
- ItemApiV1ItemsGetRequest · interface · L217-L252 — interface ItemApiV1ItemsGetRequest
- ItemApiV1ItemsIdGetRequest · interface · L259-L266 — interface ItemApiV1ItemsIdGetRequest
- ItemApi · class · L274-L298 — class ItemApi extends BaseAPI
- v1ItemsGet · method · L283-L285 — public v1ItemsGet(requestParameters: ItemApiV1ItemsGetRequest = {}, options?: RawAxiosRequestConfig)
- v1ItemsIdGet · method · L295-L297 — public v1ItemsIdGet(requestParameters: ItemApiV1ItemsIdGetRequest, options?: RawAxiosRequestConfig)
