import { describe, expect, it } from "vitest";
import { REPORT } from "../../../../src/constants/AppConstants";
import {
  CustomerComplaintSummaryQuerySchema,
  CustomerComplaintTrendQuerySchema,
  CustomerComplaintTopProductsQuerySchema,
  CustomerComplaintDetailsQuerySchema,
} from "../../../../src/schemas/CustomerComplaintReportSchema";
import {
  buildComplaintScope,
  buildComplaintPeriods,
  buildPeriodTable,
} from "../../../../src/usecases/reports/customerComplaint/CustomerComplaintQueryHelper";

const base = {
  dateFrom: "2026-10-01",
  dateTo: "2026-10-09",
  category: "PANEL" as const,
  timezone: "Asia/Jakarta",
};

describe("Customer complaint validation and local calendar boundaries", () => {
  it("defaults category/granularity/page and ignores unrelated endpoint filters", () => {
    const dates = { dateFrom: base.dateFrom, dateTo: base.dateTo };
    expect(
      CustomerComplaintSummaryQuerySchema.parse({
        ...dates,
        reasonCode: "TOO_COARSE",
      }),
    ).toEqual({ ...dates, category: "PANEL" });
    expect(CustomerComplaintTrendQuerySchema.parse(dates).granularity).toBe(
      "daily",
    );
    expect(CustomerComplaintDetailsQuerySchema.parse(dates).page).toBe(1);
  });

  it.each([
    { dateFrom: "2026-02-30" },
    { dateTo: "2026-09-30" },
    { dateTo: "2027-04-02" },
    { category: "ALL" },
    { timezone: "Invalid/Timezone" },
    { timezone: "+07:00" },
  ])("rejects invalid common input %j", (override) => {
    expect(
      CustomerComplaintSummaryQuerySchema.safeParse({ ...base, ...override })
        .success,
    ).toBe(false);
  });

  it("uses calendar-month range validation with month-end clamping", () => {
    expect(
      CustomerComplaintSummaryQuerySchema.safeParse({
        dateFrom: "2026-08-31",
        dateTo: "2027-02-28",
      }).success,
    ).toBe(true);
    expect(
      CustomerComplaintSummaryQuerySchema.safeParse({
        dateFrom: "2026-08-31",
        dateTo: "2027-03-01",
      }).success,
    ).toBe(false);
  });

  it.each([
    ["0000-01-01", "0000-01-02"],
    ["0099-01-01", "1999-07-01"],
    ["0100-01-01", "0100-01-02"],
    ["1000-01-01", "1000-01-02"],
    ["9999-12-30", "9999-12-31"],
  ])("rejects unsupported dates %s to %s on every endpoint", (dateFrom, dateTo) => {
    for (const schema of [
      CustomerComplaintSummaryQuerySchema,
      CustomerComplaintTrendQuerySchema,
      CustomerComplaintTopProductsQuerySchema,
      CustomerComplaintDetailsQuerySchema,
    ]) {
      const result = schema.safeParse({ ...base, dateFrom, dateTo });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((issue) =>
          issue.message === "CustomerComplaintDateUnsupported",
        )).toBe(true);
      }
    }
  });

  it.each(["daily", "weekly", "monthly"] as const)(
    "rejects an oversized %s range before allocating calendar buckets",
    (granularity) => {
      expect.assertions(1);
      try {
        buildComplaintPeriods({
          ...base, dateFrom: "0099-01-01", dateTo: "1999-07-01",
        }, granularity);
      } catch (error) {
        expect(error).toMatchObject({ isApiError: true, num: 422 });
      }
    },
  );

  it.each([
    REPORT.CUSTOMER_COMPLAINT.MIN_DATE,
    REPORT.CUSTOMER_COMPLAINT.MAX_DATE,
  ])("supports boundary date %s for every trend granularity", (date) => {
    const query = { ...base, dateFrom: date, dateTo: date };
    expect(CustomerComplaintSummaryQuerySchema.safeParse(query).success).toBe(true);
    for (const granularity of ["daily", "weekly", "monthly"] as const) {
      const [bucket] = buildComplaintPeriods(query, granularity);
      expect(bucket.startUtc).toBe(buildComplaintScope(query).replacements.startUtc);
      expect(bucket.endUtc).toBe(buildComplaintScope(query).replacements.endUtc);
    }
  });

  it("keeps the longest valid six-calendar-month range bounded", () => {
    const query = { ...base, dateFrom: "2026-03-01", dateTo: "2026-09-01" };
    expect(CustomerComplaintTrendQuerySchema.safeParse(query).success).toBe(true);
    expect(buildComplaintPeriods(query, "daily")).toHaveLength(185);
  });

  it("rejects incompatible reason, invalid page and granularity", () => {
    expect(
      CustomerComplaintTopProductsQuerySchema.safeParse({
        ...base,
        reasonCode: "TOO_COARSE",
      }).success,
    ).toBe(false);
    expect(
      CustomerComplaintDetailsQuerySchema.safeParse({ ...base, page: 1.5 })
        .success,
    ).toBe(false);
    expect(
      CustomerComplaintDetailsQuerySchema.safeParse({ ...base, page: 0 })
        .success,
    ).toBe(false);
    expect(
      CustomerComplaintTrendQuerySchema.safeParse({
        ...base,
        granularity: "yearly",
      }).success,
    ).toBe(false);
    expect(
      CustomerComplaintTopProductsQuerySchema.safeParse({
        ...base,
        category: "ACCESSORY",
        reasonCode: "TOO_COARSE",
      }).success,
    ).toBe(true);
  });

  it.each([
    ["Asia/Singapore", "2026-09-30 16:00:00.000"],
    ["Asia/Kuala_Lumpur", "2026-09-30 16:00:00.000"],
    ["Asia/Jakarta", "2026-09-30 17:00:00.000"],
  ])(
    "resolves %s local midnight into UTC without SG fallback",
    (timezone, startUtc) => {
      expect(
        buildComplaintScope({ ...base, timezone }).replacements.startUtc,
      ).toBe(startUtc);
    },
  );

  it("clips weekly buckets to filter bounds while retaining Monday labels", () => {
    const buckets = buildComplaintPeriods(
      { ...base, dateFrom: "2026-10-07", dateTo: "2026-10-08" },
      "weekly",
    );
    expect(buckets).toEqual([
      {
        period: "2026-10-05",
        startUtc: "2026-10-06 17:00:00.000",
        endUtc: "2026-10-08 17:00:00.000",
      },
    ]);
  });

  it("uses next local midnight as exclusive end, including all subsecond records", () => {
    const scope = buildComplaintScope({ ...base, dateTo: "2026-10-01" });
    expect(scope.replacements.endUtc).toBe("2026-10-01 17:00:00.000");
    expect(scope.where).toContain("c.createdAt < :endUtc");
  });

  it.each([
    ["2026-03-08", 23],
    ["2026-11-01", 25],
  ])("handles DST calendar day %s as %i hours", (date, hours) => {
    const [bucket] = buildComplaintPeriods(
      { ...base, dateFrom: date, dateTo: date, timezone: "America/New_York" },
      "daily",
    );
    const duration =
      new Date(bucket.endUtc.replace(" ", "T") + "Z").getTime() -
      new Date(bucket.startUtc.replace(" ", "T") + "Z").getTime();
    expect(duration / 3600000).toBe(hours);
  });

  it("builds clipped monthly periods and parameterized bounded interval SQL", () => {
    const buckets = buildComplaintPeriods(
      { ...base, dateFrom: "2026-09-30", dateTo: "2026-10-02" },
      "monthly",
    );
    expect(buckets.map((row) => row.period)).toEqual(["2026-09", "2026-10"]);
    expect(buckets[0].endUtc).toBe(buckets[1].startUtc);
    const table = buildPeriodTable(buckets);
    expect(table.sql).toContain("UNION ALL");
    expect(table.sql).not.toContain("2026-09-30");
    expect(table.replacements.period1).toBe("2026-10");
  });
});
