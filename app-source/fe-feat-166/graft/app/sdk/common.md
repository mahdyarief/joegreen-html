# app/sdk/common.ts

- assertParamExists · function · L32-L36 — assertParamExists = function (functionName: string, paramName: string, paramValue: unknown)
- setApiKeyToObject · function · L42-L49 — setApiKeyToObject = async function (object: any, keyParamName: string, configuration?: Configuration)
- setBasicAuthToObject · function · L55-L59 — setBasicAuthToObject = function (object: any, configuration?: Configuration)
- setBearerAuthToObject · function · L65-L72 — setBearerAuthToObject = async function (object: any, configuration?: Configuration)
- setOAuthToObject · function · L78-L85 — setOAuthToObject = async function (object: any, name: string, scopes: string[], configuration?: Configuration)
- setFlattenedQueryParams · function · L87-L107 — function setFlattenedQueryParams(urlSearchParams: URLSearchParams, parameter: any, key: string = ""): void
- setSearchParams · function · L113-L117 — setSearchParams = function (url: URL, ...objects: any[])
- serializeDataIfNeeded · function · L123-L131 — serializeDataIfNeeded = function (value: any, requestOptions: any, configuration?: Configuration)
- toPathString · function · L137-L139 — toPathString = function (url: URL)
- createRequestFunction · function · L145-L150 — createRequestFunction = function (axiosArgs: RequestArgs, globalAxios: AxiosInstance, BASE_PATH: string, configuration?: Configuration)
