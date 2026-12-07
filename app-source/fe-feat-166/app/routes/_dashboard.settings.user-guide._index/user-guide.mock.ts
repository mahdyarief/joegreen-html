import type { ListUserGuides200ResponseDataRecordsInner } from "~/sdk";

type GuideRecord = ListUserGuides200ResponseDataRecordsInner;
type MockListParams = {
  page: number;
  pageSize: number;
  search?: string;
  format?: "pdf" | "video" | "both";
};

const MAX_TITLE =
  "Maximum Length Guide Title — This title intentionally fills the complete one hundred and fifty character limit to verify truncation and table alignment behavior"
    .padEnd(150, "X")
    .slice(0, 150);

const MAX_DESCRIPTION = (
  "This description intentionally contains the maximum supported content so the table can be checked for a stable two-line clamp, predictable row height, readable spacing, and correct alignment with format, updated date, and action columns. " +
  "It should never push the action buttons outside the table or make one row excessively tall. The remaining text repeats useful visual-test wording for the five hundred character backend limit. " +
  "User Guide descriptions may contain operational instructions, safety notes, prerequisites, and detailed navigation guidance for administrators."
)
  .padEnd(500, " Additional description content for boundary testing.")
  .slice(0, 500);

const LONG_FILE_NAME =
  "joe-green-operational-training-and-complete-administrator-reference-manual-version-2026-final-approved.pdf";

const createUpload = (
  index: number,
  kind: "pdf" | "video",
): NonNullable<GuideRecord["PdfUpload"]> => ({
  id: `mock-${kind}-upload-${index}`,
  objectKey: `permanent/user-guides/${kind}/mock-${index}`,
  isPublic: true,
  originalName:
    index === 1
      ? LONG_FILE_NAME.replace(".pdf", kind === "pdf" ? ".pdf" : ".mp4")
      : `user-guide-${index}.${kind === "pdf" ? "pdf" : "mp4"}`,
  url: `https://example.com/user-guide-${index}.${kind === "pdf" ? "pdf" : "mp4"}`,
});

const titles = [
  MAX_TITLE,
  "Getting Started with Joe Green Portal",
  "Create Order & Delivery Period",
  "QR Code Generator Manual",
  "Stock Adjustment & Reporting",
  "Scanning QR at the Yard",
  "Project Configuration and Customer Access",
  "Panel Production Workflow",
  "Delivery Confirmation Guide",
  "Replacement Order Operations",
];

const mockVisibleRoles: GuideRecord["VisibleToRoles"] = [
  { id: "mock-role-production", name: "Production Team", roleType: "INTERNAL" },
  { id: "mock-role-loading", name: "Loading Team", roleType: "INTERNAL" },
  { id: "mock-role-customer", name: "Customer Creator", roleType: "EXTERNAL" },
];

export const mockUserGuides: GuideRecord[] = Array.from(
  { length: 25 },
  (_, offset) => {
    const index = offset + 1;
    const hasPdf = index % 3 !== 0;
    const hasVideo = index % 3 !== 1;

    return {
      id: `mock-user-guide-${index}`,
      title:
        index === 7
          ? "UnbrokenTitleForOverflowTestingWithoutAnyWhitespaceCharactersABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
          : titles[offset % titles.length],
      description:
        index === 1
          ? MAX_DESCRIPTION
          : index === 8
            ? "UnbrokenDescriptionForOverflowTestingWithoutAnyWhitespaceCharactersABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
            : `Mock guide ${index} description for checking row spacing, typography, filters, and pagination behavior.`,
      PdfUpload: hasPdf ? createUpload(index, "pdf") : null,
      VideoUpload: hasVideo ? createUpload(index, "video") : null,
      VisibleToRoles:
        index % 5 === 0
          ? []
          : index % 3 === 0
            ? mockVisibleRoles.slice(0, 2)
            : index % 2 === 0
              ? mockVisibleRoles.slice(2)
              : mockVisibleRoles,
      createdAt: `2026-08-${String(((index + 4) % 28) + 1).padStart(2, "0")}T08:00:00.000Z`,
      updatedAt:
        index % 5 === 0
          ? null
          : `2026-09-${String((index % 6) + 1).padStart(2, "0")}T08:00:00.000Z`,
    };
  },
);

export const getMockUserGuideList = ({
  page,
  pageSize,
  search,
  format,
}: MockListParams) => {
  const normalizedSearch = search?.trim().toLowerCase();
  const filteredRecords = mockUserGuides.filter((guide) => {
    const matchesSearch =
      !normalizedSearch || guide.title.toLowerCase().includes(normalizedSearch);
    const matchesFormat =
      !format ||
      (format === "pdf" && Boolean(guide.PdfUpload)) ||
      (format === "video" && Boolean(guide.VideoUpload)) ||
      (format === "both" &&
        Boolean(guide.PdfUpload) &&
        Boolean(guide.VideoUpload));
    return matchesSearch && matchesFormat;
  });
  const offset = (page - 1) * pageSize;

  return {
    data: filteredRecords.slice(offset, offset + pageSize),
    total: filteredRecords.length,
    page,
    pageSize,
    pageNum: Math.ceil(filteredRecords.length / pageSize),
  };
};
