// Shared helpers for mock API modules. Data is cloned so callers cannot mutate the "DB" by accident.
import { scheduleSave } from "../mock/persist.js";
export const delay = (data, ms = 250) => new Promise((r) => setTimeout(() => { scheduleSave(); r(structuredClone(data)); }, ms));
export const fail = (message, ms = 250) => new Promise((_, rej) => setTimeout(() => { scheduleSave(); rej(new Error(message)); }, ms));
export function paginate(rows, { page = 1, pageSize = 10 } = {}) {
  const start = (page - 1) * pageSize;
  return { data: rows.slice(start, start + pageSize), meta: { page, pageSize, total: rows.length } };
}
export const nextId = (rows) => Math.max(0, ...rows.map((r) => r.id)) + 1;
