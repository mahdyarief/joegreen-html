// Truck API. Shape and messages follow backend-feat-166 (trucks + uploads).
import { trucks as rows, TRUCK_IN_USE_IDS } from "../mock/trucks.js";
import { delay, fail, paginate } from "./_util.js";

let uploadSeq = 0;
const clone = (t) => structuredClone(t);
const sorted = () => [...rows].sort((a, b) => a.maxLoadTon - b.maxLoadTon);

function validate(payload, id = null) {
  const { size, maxLoadTon, belowToleranceTon } = payload;
  const duplicate = rows.some((t) => t.id !== id && t.size === size && Number(t.maxLoadTon) === Number(maxLoadTon));
  if (duplicate) return "truck_size_maxload_unique";
  if (Number(belowToleranceTon) > Number(maxLoadTon)) return "Below tolerance must not exceed max load";
  return null;
}

export const trucks = {
  list({ status, size, page = 1, pageSize = 10 } = {}) {
    const filtered = sorted().filter((t) => (!status || t.status === status) && (!size || t.size === size));
    return delay(paginate(filtered, { page, pageSize }));
  },
  get(id) {
    const t = rows.find((x) => x.id === String(id));
    return t ? delay(clone(t)) : fail("Truck not found");
  },
  create(payload) {
    const err = validate(payload);
    if (err) return fail(err);
    const now = new Date().toISOString();
    const upload = payload.ImageUpload ?? null;
    const row = {
      id: `trk-${Date.now().toString(36)}`,
      size: payload.size,
      maxLoadTon: Number(payload.maxLoadTon),
      belowToleranceTon: Number(payload.belowToleranceTon),
      aboveToleranceTon: Number(payload.aboveToleranceTon),
      status: payload.status,
      ImageUploadId: upload?.id ?? null,
      ImageUpload: upload,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    rows.push(row);
    return delay(clone(row));
  },
  update(id, payload) {
    const row = rows.find((x) => x.id === String(id));
    if (!row) return fail("Truck not found");
    const err = validate(payload, row.id);
    if (err) return fail(err);
    Object.assign(row, {
      size: payload.size,
      maxLoadTon: Number(payload.maxLoadTon),
      belowToleranceTon: Number(payload.belowToleranceTon),
      aboveToleranceTon: Number(payload.aboveToleranceTon),
      status: payload.status,
      ImageUploadId: payload.ImageUpload?.id ?? row.ImageUploadId,
      ImageUpload: payload.ImageUpload ?? row.ImageUpload,
      updatedAt: new Date().toISOString(),
    });
    return delay(clone(row));
  },
  remove(id) {
    const key = String(id);
    const i = rows.findIndex((x) => x.id === key);
    if (i < 0) return fail("Truck not found");
    if (TRUCK_IN_USE_IDS.includes(key)) return fail("This truck is still assigned to active delivery order(s) and cannot be deleted.");
    rows.splice(i, 1);
    return delay({ ok: true });
  },
  // Mock of POST /v1/upload/presigned-url: keeps the object URL produced by components/upload.js.
  upload(file) {
    const id = `up-${Date.now().toString(36)}-${++uploadSeq}`;
    return delay({ id, objectKey: `truck/image/${id}`, isPublic: true, originalName: file?.name ?? "image.png", url: file?.url ?? "" });
  },
};
