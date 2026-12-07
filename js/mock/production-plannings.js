import { master, orderData, production } from "./staging-data.js";

// Source: staging tb_production_planning and related lane, PO, source and bundle tables.
export const { plannings } = production;
export const { products } = master;
export const { salesOrders } = orderData;
export const planningToday = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Singapore", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date());
