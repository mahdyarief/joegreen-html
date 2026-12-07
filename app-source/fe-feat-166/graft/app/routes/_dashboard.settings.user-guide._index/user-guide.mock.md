# app/routes/_dashboard.settings.user-guide._index/user-guide.mock.ts

- GuideRecord · type · L3-L3 — type GuideRecord = ListUserGuides200ResponseDataRecordsInner;
- MockListParams · type · L4-L9 — type MockListParams = { page: number; pageSize: number; search?: string; format?: "pdf" | "video" | "both"; };
- createUpload · function · L27-L39 — createUpload = ( index: number, kind: "pdf" | "video", ): NonNullable<GuideRecord["PdfUpload"]>
- getMockUserGuideList · function · L98-L126 — getMockUserGuideList = ({ page, pageSize, search, format, }: MockListParams)
