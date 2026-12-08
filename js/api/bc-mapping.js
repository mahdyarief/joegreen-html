// BC item mapping (MD-01): read / save the rules and check one BC item against them, naming the rule that fails.
// Mirrors the backend import preview (`resolveLocalStatus`, `buildPanelPreviewIdentity` in
// backend-feat-166 SearchBcItemsUseCase.ts) with the rules read from settings instead of code.
import { bcMapping } from "../mock/bc-mapping.js";
import { bcItems } from "../mock/bc-items.js";
import { products } from "../mock/products.js";
import { isBcItemLinkedToProduct, mapBcItemToProduct } from "../pages/master-data/product-logic.js";
import { findWireType } from "../lib/wire-types.js";
import { generateItemCode } from "../pages/inventories/item-code-logic.js";
import { canSelectPanelType } from "../lib/panel-types.js";
import { auth } from "../auth.js";
import { delay, fail } from "./_util.js";
import { emit } from "../tour/events.js";

const whole = v => v !== null && v !== "" && Number.isInteger(Number(v));
const skip = (rule, reason, fix) => ({ status: "SKIPPED", rule, reason: `${rule}: ${reason}`, fix });

const tailRule = v => typeof v === "string" ? { wireType: v } : v; // a plain string is the older "tail → wire type" form

// Returns { status: "NEW", category, panelType?, wireType?, wiredCode?, grooveCount?, wireTail? } or { status: "SKIPPED", rule, reason, fix? }.
// fix = { group, key } names the mapping row that would unblock the item (R1–R3 only).
export function checkBcItem(item, m = bcMapping, currentPanelType) {
  const no = String(item.no ?? "").toUpperCase();
  if (item.localStatus?.deletedAt) return skip("R7", "the product was deleted in E-Ordering; restore it instead of importing");
  if (new RegExp(m.accessoryPattern).test(no)) return { status: "NEW", category: "ACCESSORY" };
  if (!(Number(item.thickness) > 0)) {
    return skip("R4", `not a panel (no thickness) and Item No ${no} does not match the accessory pattern ${m.accessoryPattern}`);
  }
  const missing = ["thickness", "diameter", "hollow", "width", "length"].filter(k => !whole(item[k]));
  if (missing.length) return skip("R5", `${missing.join(", ")} empty or not whole mm in BC; fix it in BC`);
  const invalid = ["width", "length"].filter(key => Number(item[key]) <= 0);
  if (invalid.length) return skip("R5", `${invalid.join(", ")} must be greater than 0 mm in BC; fix it in BC`);
  // R1a: the BC panel code wins over the prefix.
  const code = String(item.panel ?? "").toUpperCase(), panelRule = m.panelCodes?.[code];
  const prefix = no.slice(0, 2), panelType = panelRule?.panelType || m.prefixes[prefix], grooveCount = panelRule?.grooveCount ?? 0;
  const by = panelRule?.panelType ? `panel code ${code}` : `prefix ${prefix}`;
  const fix = code && m.panelCodes && !panelRule ? { group: "panelCodes", key: code } : { group: "prefixes", key: prefix };
  if (!panelType) return skip("R1", code ? `panel code ${code} and prefix ${prefix} not mapped` : `prefix ${prefix} not mapped`, fix);
  if (!canSelectPanelType(panelType, currentPanelType)) {
    return skip("R1", `${by} requires an active panel type (currently ${panelType})`, panelRule?.panelType ? { group: "panelCodes", key: code } : fix);
  }
  const tail = Object.keys(m.wireTails).sort((a, b) => b.length - a.length).find(t => no.endsWith(t));
  if (tail) {
    const { wireType, wiredCode = "00" } = tailRule(m.wireTails[tail]);
    return { status: "NEW", category: "PANEL", panelType, wireType, wiredCode, grooveCount, wireTail: tail };
  }
  const match = no.match(/([A-Z])(\d{2})$/);
  if (!match) {
    const encodedTail = no.slice(16);
    return /^[A-Z0-9]{2,3}$/.test(encodedTail)
      ? skip("R2", `wire tail ${encodedTail} not mapped`, { group: "wireTails", key: encodedTail })
      : skip("R2", `wire tail of ${no} not recognised`);
  }
  if (!m.wireLetters[match[1]]) return skip("R2", `wire letter ${match[1]} not mapped`, { group: "wireLetters", key: match[1] });
  if (!m.thicknessCodes.includes(match[2])) return skip("R3", `wire code ${match[2]} not in the thickness codes`, { group: "thicknessCodes", key: match[2] });
  return { status: "NEW", category: "PANEL", panelType, wireType: m.wireLetters[match[1]], wiredCode: match[2], grooveCount, wireTail: match[0] };
}

export function evaluateBcMapping(item, rules = bcMapping, currentPanelType) {
  const result = checkBcItem(item, rules, currentPanelType);
  if (result.status !== "NEW" || result.category !== "PANEL") return result;
  const { code } = mapBcItemToProduct({ ...item, ...result });
  const itemCode = generateItemCode(code, item.length, rules.standardLengths);
  return { ...result, normalizedProductCode: code, normalizedItemCode: itemCode,
    hasDimensionMismatch: item.no.slice(2, 16) !== itemCode.slice(2, 16) };
}

function validate(next) {
  const bad = (label, values, test) => values.filter(v => !test(v)).map(v => `${label} "${v}"`);
  const errors = [
    ...bad("Prefix", Object.keys(next.prefixes), k => /^[A-Z]{2}$/.test(k)),
    ...Object.entries(next.prefixes).filter(([key, type]) => !canSelectPanelType(type, bcMapping.prefixes[key]))
      .map(([, type]) => `Panel type "${type}"`),
    ...bad("Panel code", Object.keys(next.panelCodes ?? {}), k => /^[A-Z0-9]{2,8}$/.test(k)),
    ...Object.entries(next.panelCodes ?? {}).flatMap(([key, { panelType, grooveCount }]) => [
      ...panelType && !canSelectPanelType(panelType, bcMapping.panelCodes?.[key]?.panelType) ? [`Panel type "${panelType}"`] : [],
      ...grooveCount == null || Number.isInteger(grooveCount) && grooveCount >= 0 && grooveCount <= 9 ? [] : [`Groove count for ${key}`]]),
    ...bad("Wire letter", Object.keys(next.wireLetters), k => /^[A-Z]$/.test(k)), ...bad("Wire tail", Object.keys(next.wireTails), k => /^[A-Z0-9]{2,4}$/.test(k)),
    ...bad("Wire type", [...Object.values(next.wireLetters), ...Object.values(next.wireTails).map(v => tailRule(v).wireType)], v => Boolean(findWireType(v))),
    ...bad("Wire code", Object.values(next.wireTails).map(v => tailRule(v).wiredCode).filter(Boolean), v => v === "00" || next.thicknessCodes.includes(v)),
    ...bad("Thickness code", next.thicknessCodes, v => /^\d{2}$/.test(v)), ...bad("Standard length", next.standardLengths, v => Number.isInteger(v) && v > 0),
  ];
  if (!next.accessoryPattern?.trim()) errors.push("Accessory pattern is required");
  else {
    try { new RegExp(next.accessoryPattern); } catch { errors.push("Accessory pattern is not a valid pattern"); }
  }
  return errors;
}

export const bcMappingApi = {
  get: () => delay(structuredClone(bcMapping)),
  itemNumbers: () => delay(bcItems.map(row => row.no).sort()),
  preview(itemNo, rules = bcMapping) {
    const item = bcItems.find(row => row.no.toUpperCase() === itemNo.trim().toUpperCase());
    if (!item) return fail("BC item not found.");
    const errors = validate(rules);
    if (errors.length) return fail(`Check the mapping values first: ${errors.join(", ")}.`);
    const product = products.find(row => row.id === item.localStatus.productMasterId ||
      isBcItemLinkedToProduct(row, item.no));
    const source = product?.deletedAt ? { ...item, localStatus: { deletedAt: product.deletedAt } } : item;
    return delay({
      itemNo: item.no,
      description: item.description,
      bcPanelCode: item.panel,
      bcWireLabel: item.wiredNonWired,
      linkedProductCode: product?.code,
      ...evaluateBcMapping(source, rules, product?.panelType),
    });
  },
  save(next) {
    if (!auth.has("settings.system_setting.manage")) return fail("You do not have permission to change the BC mapping.");
    const errors = validate(next);
    if (errors.length) return fail(`Not saved: ${errors.join(", ")}.`);
    Object.assign(bcMapping, structuredClone(next));
    emit("mapping:saved");
    return delay(structuredClone(bcMapping));
  },
};
