import { auth } from "../auth.js";
import { canSelectPanelType, findPanelType } from "../lib/panel-types.js";
import { panelWeights as rows } from "../mock/panel-weights.js";
import { products } from "../mock/products.js";
import { isFixedWireType } from "../pages/master-data/product-logic.js";
import { delay, fail, paginate } from "./_util.js";

export const panelWeightDimensions = [
  { name: "thicknessMm", label: "Thickness (mm)", min: 1, max: 999 },
  { name: "diameterMm", label: "Hollow diameter (mm)", min: 0, max: 255 },
  { name: "hollowCount", label: "Hollows", min: 0, max: 99 },
  { name: "widthMm", label: "Width (mm)", min: 1, max: 999 },
];
export const panelWeightWireOptions = [
  { value: "NON_WIRE", label: "Non-wired" },
  { value: "WIRED", label: "Wired" },
];

const profileKeys = ["panelType", "wireCategory", ...panelWeightDimensions.map(({ name }) => name)];
const sameProfile = (a, b) => profileKeys.every(key => a[key] === b[key]);
const linkedProducts = id => products.filter(product => product.source !== "BC" && product.panelWeightProfileId === id);

export function findPanelWeight(product) {
  if (product.category !== "PANEL" || product.source === "BC") return null;
  const wireCategory = product.wireType === "WIRED" ? "WIRED" : isFixedWireType(product.wireType) ? "NON_WIRE" : null;
  if (!wireCategory) return null;
  const profile = { ...product, wireCategory };
  return rows.find(row => sameProfile(row, profile)) ?? null;
}

function save(id, body) {
  if (!auth.has("settings.system_setting.manage")) return fail("You do not have permission to manage panel weights.");
  const current = id && rows.find(row => row.id === id);
  if (id && !current) return fail("Panel weight profile not found.");
  const next = Object.fromEntries(profileKeys.map(key => [key, body[key]]));
  const { dryWeightPerM2 } = body;
  if (!canSelectPanelType(next.panelType, current?.panelType)) return fail("Select an active panel type.");
  if (!panelWeightWireOptions.some(option => option.value === next.wireCategory)) return fail("Select a wire category.");
  if (panelWeightDimensions.some(({ name, min, max }) =>
    !Number.isSafeInteger(next[name]) || next[name] < min || next[name] > max)) {
    return fail("Enter each dimension and hollow count within the indicated range.");
  }
  if (!Number.isFinite(dryWeightPerM2) || dryWeightPerM2 <= 0 || dryWeightPerM2 > 9999.99
    || Number(dryWeightPerM2.toFixed(2)) !== dryWeightPerM2) {
    return fail("Enter a positive dry weight up to 9,999.99 kg/m² with at most two decimal places.");
  }
  if (rows.some(row => row !== current && sameProfile(row, next))) return fail("This panel weight profile already exists.");
  const linked = current ? linkedProducts(id) : [];
  if (linked.length && !sameProfile(current, next)) return fail("This profile is in use. Edit its weight or add a different profile.");
  const row = { ...next, id: current?.id ?? crypto.randomUUID(), dryWeightPerM2 };
  if (current) Object.assign(current, row);
  else rows.push(row);
  const updatedAt = new Date().toISOString();
  for (const product of linked) Object.assign(product, { dryWeightPerM2, updatedAt });
  return delay(row);
}

export const panelWeights = {
  list({ search = "", panelType, page, pageSize } = {}) {
    if (!auth.has("settings.system_setting.read")) return fail("You do not have permission to read panel weights.");
    const words = search.trim().toLowerCase().split(/\s+/);
    const matches = rows.filter(row => {
      if (panelType && row.panelType !== panelType) return false;
      const label = findPanelType(row.panelType)?.label ?? row.panelType;
      const value = [label, row.panelType, ...profileKeys.slice(1).map(key => row[key])].join(" ").toLowerCase();
      return words.every(word => value.includes(word));
    });
    const result = paginate(matches, { page, pageSize });
    return delay({ ...result, data: result.data.map(row => ({ ...row, linkedProductCount: linkedProducts(row.id).length })) });
  },
  create: body => save(null, body),
  update: (id, body) => save(id, body),
};
