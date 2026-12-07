import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

dayjs.extend(utc);
dayjs.extend(timezone);

export const SG_TZ = "Asia/Singapore";

export const nowSG = () => dayjs().tz(SG_TZ);

export const toSG = (date: string | dayjs.Dayjs) => dayjs(date).tz(SG_TZ);

export const sgToUtcIso = (date: dayjs.Dayjs) =>
  date.tz(SG_TZ).utc().toISOString();

export default dayjs;
