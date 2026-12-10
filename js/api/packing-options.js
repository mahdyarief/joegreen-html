// Packing options catalog (Product Settings): the special packing choices Production Planning offers per source line.
import { auth } from "../auth.js";
import { packingOptions as rows } from "../mock/packing-options.js";
import { delay, fail } from "./_util.js";

const clean = value => String(value ?? "").trim().replace(/\s+/g, " ");
const manage = () => auth.has("settings.system_setting.manage");
const permissionError = () => fail("You do not have permission to manage packing options.");
const taken = (label, id) => rows.find(row => row.id !== id && row.label.toLowerCase() === label.toLowerCase());

export const packingOptions = {
  list() { return delay(rows.map(row => ({ ...row }))); },
  create(body) {
    if (!manage()) return permissionError();
    const label = clean(body.label);
    if (!label) return fail("Enter a packing option.");
    if (taken(label)) return fail(`Packing option "${label}" already exists.`);
    const row = { id: Math.max(0, ...rows.map(item => item.id)) + 1, label, active: true };
    rows.push(row);
    return delay({ ...row });
  },
  update(id, { label, active }) {
    if (!manage()) return permissionError();
    const row = rows.find(item => item.id === id);
    if (!row) return fail("Packing option not found.");
    label = clean(label);
    if (!label) return fail("Enter a packing option.");
    if (taken(label, id)) return fail(`Packing option "${label}" already exists.`);
    if (typeof active !== "boolean") return fail("Select a status.");
    Object.assign(row, { label, active });
    return delay({ ...row });
  },
  remove(id) {
    if (!manage()) return permissionError();
    const index = rows.findIndex(row => row.id === id);
    if (index < 0) return fail("Packing option not found.");
    rows.splice(index, 1);
    return delay({ id });
  },
};
