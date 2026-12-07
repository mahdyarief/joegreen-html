import type { Dayjs } from "dayjs";
import dayjs from "~/lib/dayjs";
import type { V1OrdersPostRequestDeliveryPeriodEnum } from "~/sdk";

export type OrderDeliveryPeriod = V1OrdersPostRequestDeliveryPeriodEnum;

// Preserve calendar labels; these values are not instants to convert to SG/UTC.
export const parseOrderDateOnly = (value: string): Dayjs => dayjs(value);

export const getOrderDeliveryEndDate = (
  start: Dayjs | null | undefined,
  period: OrderDeliveryPeriod,
): Dayjs | null => {
  if (!start?.isValid()) return null;

  const date = parseOrderDateOnly(start.format("YYYY-MM-DD"));
  switch (period) {
    case "DAY":
      return date;
    case "WEEK":
      return date.add(6, "day");
    case "MONTH":
      return date.add(1, "month");
  }
};
