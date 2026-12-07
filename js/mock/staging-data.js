import { stagingMasterData, stagingActivity, read, numeric } from "./staging-preview.js";
import { stagingOrders, stagingProduction } from "./staging-transactions.js";

export const master = stagingMasterData();
export const orderData = stagingOrders(master);
export const production = stagingProduction(master, orderData.orders);
export const activity = stagingActivity(master.projects, orderData.orders);
// Source: staging tb_system_setting.
export const systemSettings = read("tb_system_setting").map(row => numeric(row, "id"));
