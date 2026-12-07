import { production } from "./staging-data.js";

// Source: staging tb_item, tb_production_planning_bundle and tb_inventory_movement.
export const { items, bundles, inventoryMovements } = production;
// Source: staging tb_qr_batch and tb_qr_bundle have no records.
export const mobileBatches = [];
export const persistStock = () => {};
