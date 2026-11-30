// REFERENCE API MODULE: list/get/remove over a mock array.
import { trucks as rows } from "../mock/trucks.js";
import { delay, fail, paginate } from "./_util.js";

export const trucks = {
  list({ status, size, ...page } = {}) {
    return delay(paginate(rows.filter((t) => (!status || t.status === status) && (!size || t.size === size)), page));
  },
  get(id) {
    const t = rows.find((x) => x.id === Number(id));
    return t ? delay(t) : fail("Truck not found");
  },
  remove(id) {
    const i = rows.findIndex((x) => x.id === Number(id));
    if (i < 0) return fail("Truck not found");
    rows.splice(i, 1);
    return delay({ ok: true });
  },
};
