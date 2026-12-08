// MD-01: resolve incoming BC items from the catalogs and known BC compatibility rules.
import { bcItemRules } from "../mock/bc-mapping.js";
import { mapBcItemToProduct } from "../pages/master-data/product-logic.js";
import { findWireType, wireTypeFromTail } from "../lib/wire-types.js";
import { generateItemCode } from "../pages/inventories/item-code-logic.js";
import { canSelectPanelType, findPanelTypeByItemPrefix } from "../lib/panel-types.js";

const whole = value => value !== null && value !== "" && Number.isInteger(Number(value));
const skip = (rule, reason, fix) => ({ status: "SKIPPED", rule, reason: `${rule}: ${reason}`, fix });
const compatibilityTails = Object.keys(bcItemRules.wireTails).sort((a, b) => b.length - a.length);

export function checkBcItem(item, current) {
  const no = String(item.no ?? "").toUpperCase();
  if (item.localStatus?.deletedAt) return skip("R7", "the product was deleted in E-Ordering; restore it instead of importing");
  if (new RegExp(bcItemRules.accessoryPattern).test(no)) return { status: "NEW", category: "ACCESSORY" };
  if (!(Number(item.thickness) > 0)) {
    return skip("R4", `not a panel (no thickness) and Item No ${no} does not match the accessory pattern ${bcItemRules.accessoryPattern}`);
  }
  const missing = ["thickness", "diameter", "hollow", "width", "length"].filter(key => !whole(item[key]));
  if (missing.length) return skip("R5", `${missing.join(", ")} empty or not whole mm in BC; fix it in BC`);
  const invalid = ["width", "length"].filter(key => Number(item[key]) <= 0);
  if (invalid.length) return skip("R5", `${invalid.join(", ")} must be greater than 0 mm in BC; fix it in BC`);

  const prefix = no.slice(0, 2);
  const panelRule = bcItemRules.panelCodes[String(item.panel ?? "").toUpperCase()];
  const panelType = panelRule?.panelType || findPanelTypeByItemPrefix(prefix)?.code;
  const panelFix = { group: "prefixes", key: prefix };
  if (!panelType) return skip("R1", `prefix ${prefix} is missing from Panel Types`, panelFix);
  if (!canSelectPanelType(panelType, current?.panelType)) {
    return skip("R1", `prefix ${prefix} requires an active panel type (${panelType})`, panelFix);
  }

  // Some BC Item Nos have an older dimension layout, so identify the wire tail from the end.
  const aliasTail = compatibilityTails.find(tail => no.endsWith(tail));
  const alias = bcItemRules.wireTails[aliasTail];
  const wire = alias ? { code: alias.wireType, wiredCode: alias.wiredCode ?? "00", tail: aliasTail } : wireTypeFromTail(no);
  const wireTail = wire?.tail ?? (no.match(/[A-Z]\d{2}$/)?.[0] || no.slice(16));
  const wireType = findWireType(wire?.code);
  const wireFix = { group: "wireTails", key: wireTail };
  if (!wireType) return skip("R2", `wire tail ${wireTail} is missing from Wire Types`, wireFix);
  if (!wireType.active && wireType.code !== current?.wireType) {
    return skip("R2", `wire tail ${wireTail} requires an active wire type (${wireType.label})`, wireFix);
  }
  if (wireType.usesWireCode && !bcItemRules.thicknessCodes.includes(wire.wiredCode)) {
    return skip("R3", `wire code ${wire.wiredCode} not in the BC thickness codes`);
  }
  return { status: "NEW", category: "PANEL", panelType, wireType: wireType.code,
    wiredCode: wire.wiredCode, grooveCount: panelRule?.grooveCount ?? 0, wireTail };
}

export function evaluateBcMapping(item, current) {
  const result = checkBcItem(item, current);
  if (result.status !== "NEW" || result.category !== "PANEL") return result;
  const { code } = mapBcItemToProduct({ ...item, ...result });
  const itemCode = generateItemCode(code, item.length);
  return { ...result, normalizedProductCode: code, normalizedItemCode: itemCode,
    hasDimensionMismatch: item.no.slice(2, 16) !== itemCode.slice(2, 16) };
}
