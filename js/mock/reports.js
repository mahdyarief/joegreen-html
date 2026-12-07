import { master, orderData } from "./staging-data.js";

// Source: staging tb_order, tb_order_item, tb_customer and tb_product_master.
export const { reportOrders } = orderData;
export const reportCustomers = master.customers.map(row => ({ ...row, id: String(row.id) }));
export const reportProducts = master.products;
// Source: staging tb_order_replacement_claim has no records.
export const complaints = [];
