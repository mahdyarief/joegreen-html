// BC item mapping (MD-01): read / save the rules and check one BC item against them, naming the rule that fails.
// Mirrors the backend import preview (`resolveLocalStatus`, `buildPanelPreviewIdentity` in
// backend-feat-166 SearchBcItemsUseCase.ts) with the rules read from settings instead of code.
import { bcMapping } from "../mock/bc-mapping.js";
import { wireOptions } from "../pages/master-data/product-logic.js";
import { canSelectPanelType } from "../lib/panel-types.js";
import { auth } from "../auth.js";
import { delay, fail } from "./_util.js";
import { emit } from "../tour/events.js";

const WIRE_TYPES = wireOptions.map(o => o.value);
const whole = v => v !== null && v !== "" && Number.isInteger(Number(v));
const skip = (rule, reason, fix) => ({ status: "SKIPPED", rule, reason: `${rule}: ${reason}`, fix });

// Returns { status: "NEW", category, panelType?, wireType?, wiredCode? } or { status: "SKIPPED", rule, reason, fix? }.
// fix = { group, key } names the mapping row that would unblock the item (R1–R3 only).
export function checkBcItem(item, m = bcMapping, currentPanelType) {
  const no = String(item.no ?? "").toUpperCase();
  if (item.localStatus?.deletedAt) return skip("R7", "the product was deleted in E-Ordering; restore it instead of importing");
  if (!(Number(item.thickness) > 0)) {
    return new RegExp(m.accessoryPattern).test(no) ? { status: "NEW", category: "ACCESSORY" }
      : skip("R4", `not a panel (no thickness) and Item No ${no} does not match the accessory pattern ${m.accessoryPattern}`);
  }
  const missing = ["thickness", "diameter", "hollow", "width", "length"].filter(k => !whole(item[k]));
  if (missing.length) return skip("R5", `${missing.join(", ")} empty or not whole mm in BC; fix it in BC`);
  const prefix = no.slice(0, 2), panelType = m.prefixes[prefix];
  if (!panelType) return skip("R1", `prefix ${prefix} not mapped`, { group: "prefixes", key: prefix });
  if (!canSelectPanelType(panelType, currentPanelType)) {
    return skip("R1", `prefix ${prefix} requires an active panel type (currently ${panelType})`, { group: "prefixes", key: prefix });
  }
  const tail = Object.keys(m.wireTails).find(t => no.endsWith(t));
  if (tail) return { status: "NEW", category: "PANEL", panelType, wireType: m.wireTails[tail], wiredCode: "00" };
  const match = no.match(/([A-Z])(\d{2})$/);
  if (!match) return skip("R2", `wire tail of ${no} not recognised`);
  if (!m.wireLetters[match[1]]) return skip("R2", `wire letter ${match[1]} not mapped`, { group: "wireLetters", key: match[1] });
  if (!m.thicknessCodes.includes(match[2])) return skip("R3", `wire code ${match[2]} not in the thickness codes`, { group: "thicknessCodes", key: match[2] });
  return { status: "NEW", category: "PANEL", panelType, wireType: m.wireLetters[match[1]], wiredCode: match[2] };
}

function validate(next) {
  const bad = (label, values, test) => values.filter(v => !test(v)).map(v => `${label} "${v}"`);
  const errors = [
    ...bad("Prefix", Object.keys(next.prefixes), k => /^[A-Z]{2}$/.test(k)),
    ...Object.entries(next.prefixes).filter(([key, type]) => !canSelectPanelType(type, bcMapping.prefixes[key]))
      .map(([, type]) => `Panel type "${type}"`),
    ...bad("Wire letter", Object.keys(next.wireLetters), k => /^[A-Z]$/.test(k)), ...bad("Wire tail", Object.keys(next.wireTails), k => /^[A-Z0-9]{2,3}$/.test(k)),
    ...bad("Wire type", [...Object.values(next.wireLetters), ...Object.values(next.wireTails)], v => WIRE_TYPES.includes(v)),
    ...bad("Thickness code", next.thicknessCodes, v => /^\d{2}$/.test(v)), ...bad("Standard length", next.standardLengths, v => Number.isInteger(v) && v > 0),
  ];
  try { new RegExp(next.accessoryPattern); } catch { errors.push("Accessory pattern is not a valid pattern"); }
  return errors;
}

export const bcMappingApi = {
  get: () => delay(structuredClone(bcMapping)),
  save(next) {
    if (!auth.has("settings.system_setting.manage")) return fail("You do not have permission to change the BC mapping.");
    const errors = validate(next);
    if (errors.length) return fail(`Not saved: ${errors.join(", ")}.`);
    Object.assign(bcMapping, structuredClone(next));
    emit("mapping:saved");
    return delay(structuredClone(bcMapping));
  },
};
