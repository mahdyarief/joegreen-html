import { master, orderData } from "./staging-data.js";

// Source: staging tb_truck and active tb_order references.
export const { trucks } = master;
export const TRUCK_IN_USE_IDS = [...new Set(orderData.orders.filter(row => row.TruckId && !row.isFulfilled).map(row => row.TruckId))];
