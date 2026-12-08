import { auth } from "../auth.js";
import { applyPanelProductNames, findPanelType, findPanelTypeByPrefix, panelPrefixes } from "../lib/panel-types.js";
import { bcMapping } from "../mock/bc-mapping.js";
import { concreteDensity } from "../mock/concrete-density.js";
import { panelTypes as rows } from "../mock/panel-types.js";
import { products } from "../mock/products.js";
import { plannings } from "../mock/production-plannings.js";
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
      code: upper(body.code), label: clean(body.label), description: clean(body.description), productPrefix: upper(body.productPrefix),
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
  update(code, { label, description, active }) {
    if (!manage()) return permissionError();
    const row = findPanelType(code);
    if (!row) return fail("Panel type not found.");
    label = clean(label);
    if (!label) return fail("Enter a panel type name.");
    if (typeof active !== "boolean") return fail("Select a status.");
    Object.assign(row, { label, active });
    if (description !== undefined) {
      const nextDescription = clean(description);
      if (nextDescription !== (row.description ?? "")) {
        row.description = nextDescription;
        applyPanelProductNames(products);
      }
    }
    return delay(row);
  },
  remove(code) {
    if (!manage()) return permissionError();
    const index = rows.findIndex(row => row.code === code);
    if (index < 0) return fail("Panel type not found.");
    if (products.some(product => product.panelType === code) ||
        plannings.some(plan => plan.sources.some(source => source.panelType === code))) {
      return fail("This panel type is used by a product or production plan. Set it to Inactive to hide it from new selections.");
    }
    for (const [prefix, type] of Object.entries(bcMapping.prefixes)) {
      if (type === code) delete bcMapping.prefixes[prefix];
    }
    for (const [panelCode, rule] of Object.entries(bcMapping.panelCodes ?? {})) {
      if (rule.panelType === code) delete bcMapping.panelCodes[panelCode];
    }
    delete concreteDensity.byPanelType[code];
    rows.splice(index, 1);
    return delay({ code });
  },
};
