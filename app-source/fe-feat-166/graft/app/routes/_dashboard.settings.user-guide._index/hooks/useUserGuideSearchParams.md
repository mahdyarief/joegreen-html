# app/routes/_dashboard.settings.user-guide._index/hooks/useUserGuideSearchParams.tsx

- UserGuideFormatFilter · type · L5-L5 — type UserGuideFormatFilter = "ALL" | "pdf" | "video" | "both";
- toBoundedInteger · function · L7-L16 — toBoundedInteger = ( value: string | null, fallback: number, maximum = Number.MAX_SAFE_INTEGER, )
- isBoundedInteger · function · L18-L25 — isBoundedInteger = ( value: string | null, maximum = Number.MAX_SAFE_INTEGER, )
- isFormatFilter · function · L27-L28 — isFormatFilter = (value: string | null): value is UserGuideFormatFilter
- useUserGuideSearchParams · function · L30-L109 — useUserGuideSearchParams = ()
- updateParams · function · L69-L85 — updateParams = ( key: "search" | "format", value?: string, navigateOpts?: NavigateOptions, )
- updatePaginationParams · function · L87-L100 — updatePaginationParams = ({ page, pageSize, }: { page: number; pageSize: number; })
