/**
 * Customer Complaint Report Schemas
 */
import { z } from "../helpers/ZodHelper";
import {
  ORDER_REPLACEMENT_CLAIM,
  PRODUCT_MASTER,
  REPORT,
} from "../constants/AppConstants";
import { isDateRangeWithinMaxMonths } from "./CommonSchema";

// ============================================
// BASE QUERY
// ============================================
const reportDate = z.iso.date().refine(
  (value) => value >= REPORT.CUSTOMER_COMPLAINT.MIN_DATE &&
    value <= REPORT.CUSTOMER_COMPLAINT.MAX_DATE,
  { error: "CustomerComplaintDateUnsupported" },
);

const CustomerComplaintBaseQuerySchema = z.object({
  dateFrom: reportDate,
  dateTo: reportDate,
  category: z
    .enum([PRODUCT_MASTER.CATEGORY.PANEL, PRODUCT_MASTER.CATEGORY.ACCESSORY])
    .default(REPORT.CUSTOMER_COMPLAINT.DEFAULT_CATEGORY),
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .refine(
      (value) => {
        if (/^[+-]/.test(value)) return false;
        try {
          new Intl.DateTimeFormat("en", { timeZone: value });
          return true;
        } catch {
          return false;
        }
      },
      { error: "ReportTimezoneInvalid" },
    )
    .optional(),
});

// ============================================
// SHARED VALIDATION
// ============================================
const reasonCode = z
  .enum([
    ...Object.values(ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL),
    ...Object.values(ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY),
  ])
  .optional();

function validateRange(
  data: { dateFrom: string; dateTo: string },
  ctx: z.RefinementCtx,
) {
  if (data.dateFrom > data.dateTo) {
    ctx.addIssue({
      code: "custom",
      path: ["dateFrom"],
      message: "DateRangeInvalid",
    });
  } else if (
    !isDateRangeWithinMaxMonths(
      data.dateFrom,
      data.dateTo,
      REPORT.CUSTOMER_COMPLAINT.MAX_DATE_RANGE_MONTHS,
    )
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["dateTo"],
      message: "DateRangeMaxSixMonths",
    });
  }
}

function validateReason(
  data: { category: "PANEL" | "ACCESSORY"; reasonCode?: string },
  ctx: z.RefinementCtx,
) {
  if (!data.reasonCode) return;
  const allowed: readonly string[] = Object.values(
    ORDER_REPLACEMENT_CLAIM.REASON_CODE[data.category],
  );
  if (!allowed.includes(data.reasonCode)) {
    ctx.addIssue({
      code: "custom",
      path: ["reasonCode"],
      message: "ReportReasonCategoryMismatch",
    });
  }
}

// ============================================
// SUMMARY QUERY
// ============================================
export const CustomerComplaintSummaryQuerySchema =
  CustomerComplaintBaseQuerySchema.superRefine(validateRange);

export type CustomerComplaintSummaryQueryDto = z.infer<
  typeof CustomerComplaintSummaryQuerySchema
>;

// ============================================
// TREND QUERY
// ============================================
export const CustomerComplaintTrendQuerySchema =
  CustomerComplaintBaseQuerySchema.extend({
    granularity: z
      .enum([
        REPORT.CUSTOMER_COMPLAINT.GRANULARITY.DAILY,
        REPORT.CUSTOMER_COMPLAINT.GRANULARITY.WEEKLY,
        REPORT.CUSTOMER_COMPLAINT.GRANULARITY.MONTHLY,
      ])
      .default(REPORT.CUSTOMER_COMPLAINT.GRANULARITY.DAILY),
  }).superRefine(validateRange);

export type CustomerComplaintTrendQueryDto = z.infer<
  typeof CustomerComplaintTrendQuerySchema
>;

// ============================================
// TOP PRODUCTS QUERY
// ============================================
export const CustomerComplaintTopProductsQuerySchema =
  CustomerComplaintBaseQuerySchema.extend({ reasonCode })
    .superRefine(validateRange)
    .superRefine(validateReason);

export type CustomerComplaintTopProductsQueryDto = z.infer<
  typeof CustomerComplaintTopProductsQuerySchema
>;

// ============================================
// DETAILS QUERY
// ============================================
export const CustomerComplaintDetailsQuerySchema =
  CustomerComplaintBaseQuerySchema.extend({
    reasonCode,
    page: z.coerce
      .number()
      .int()
      .positive()
      .max(
        Math.floor(
          Number.MAX_SAFE_INTEGER / REPORT.CUSTOMER_COMPLAINT.DETAIL_PAGE_SIZE,
        ),
      )
      .default(1),
  })
    .superRefine(validateRange)
    .superRefine(validateReason);

export type CustomerComplaintDetailsQueryDto = z.infer<
  typeof CustomerComplaintDetailsQuerySchema
>;
