import { auth } from "../auth.js";
import { findPanelType, findPanelTypeByPrefix, panelPrefixes } from "../lib/panel-types.js";
import { panelTypes as rows } from "../mock/panel-types.js";
import { delay, fail } from "./_util.js";

const clean = value => String(value ?? "").trim();
const upper = value => clean(value).toUpperCase();
const manage = () => auth.has("settings.system_setting.manage");
const permissionError = () => fail("You do not have permission to manage panel types.");

export const panelTypes = {
  list() { return delay(rows); },
  options({ include = [] } = {}) {
    return delay(rows.filter(row => row.active || include.includes(row.code))
      .map(row => ({ value: row.code, label: row.active ? row.label : `${row.label} (Inactive)`, active: row.active })));
  },
  create(body) {
    if (!manage()) return permissionError();
    const row = {
      code: upper(body.code), label: clean(body.label), productPrefix: upper(body.productPrefix),
      standardPrefix: upper(body.standardPrefix), customPrefix: upper(body.customPrefix), active: true,
    };
    if (!/^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/.test(row.code)) return fail("Enter a panel type code using letters, numbers and underscores, starting with a letter.");
    if (!row.label) return fail("Enter a panel type name.");
    if (findPanelType(row.code)) return fail(`Panel type ${row.code} already exists.`);
    if (Boolean(row.standardPrefix) !== Boolean(row.customPrefix)) return fail("Enter both the standard and custom item prefixes, or leave both blank.");
    const prefixes = panelPrefixes(row);
    if (prefixes.some(prefix => !/^[A-Z]{2}$/.test(prefix)) || !row.productPrefix) return fail("Each prefix must contain two letters.");
    if (new Set(prefixes).size !== prefixes.length) return fail("Use a different prefix in each field. Leave both item prefixes blank to use the product prefix for all lengths.");
    const taken = prefixes.find(findPanelTypeByPrefix);
    if (taken) return fail(`Prefix ${taken} already belongs to ${findPanelTypeByPrefix(taken).code}.`);
    rows.push(row);
    return delay(row);
  },
  update(code, { label, active }) {
    if (!manage()) return permissionError();
    const row = findPanelType(code);
    if (!row) return fail("Panel type not found.");
    label = clean(label);
    if (!label) return fail("Enter a panel type name.");
    if (typeof active !== "boolean") return fail("Select a status.");
    Object.assign(row, { label, active });
    return delay(row);
  },
};
