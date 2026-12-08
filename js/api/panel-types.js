import { auth } from "../auth.js";
import { applyPanelProductNames, findPanelType, findPanelTypeByPrefix, panelPrefixes } from "../lib/panel-types.js";
import { concreteDensity } from "../mock/concrete-density.js";
import { panelTypes as rows, seededPanelTypeCodes } from "../mock/panel-types.js";
import { products } from "../mock/products.js";
import { plannings } from "../mock/production-plannings.js";
import { delay, fail } from "./_util.js";

const clean = value => String(value ?? "").trim();
const upper = value => clean(value).toUpperCase();
const manage = () => auth.has("settings.system_setting.manage");
const permissionError = () => fail("You do not have permission to manage panel types.");
const isSeeded = row => row.seeded ?? seededPanelTypeCodes.has(row.code);
const catalogEntry = row => ({ ...row, seeded: isSeeded(row), densityKgPerM3: concreteDensity.byPanelType[row.code] ?? null });
const validWeight = value => value == null || (Number.isFinite(value) && value > 0);
const weightError = () => fail("Enter a positive Dry Weight (kg/m²) and Density (kg/m³), or leave either field blank.");

function setWeights(row, { dryWeightPerM2, densityKgPerM3 }) {
  if (dryWeightPerM2 !== undefined) row.dryWeightPerM2 = dryWeightPerM2;
  if (densityKgPerM3 === null) delete concreteDensity.byPanelType[row.code];
  else if (densityKgPerM3 !== undefined) concreteDensity.byPanelType[row.code] = densityKgPerM3;
}

export const panelTypes = {
  list() { return delay(rows.map(catalogEntry)); },
  options({ include = [] } = {}) {
    return delay(rows.filter(row => row.active || include.includes(row.code))
      .map(row => ({ value: row.code, label: row.active ? row.label : `${row.label} (Inactive)`, active: row.active })));
  },
  create(body) {
    if (!manage()) return permissionError();
    const row = {
      code: upper(body.code), label: clean(body.label), description: clean(body.description), productPrefix: upper(body.productPrefix),
      standardPrefix: upper(body.standardPrefix), customPrefix: upper(body.customPrefix), active: true, seeded: false,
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
    if (!validWeight(body.dryWeightPerM2) || !validWeight(body.densityKgPerM3)) return weightError();
    setWeights(row, body);
    rows.push(row);
    return delay(catalogEntry(row));
  },
  update(code, { label, description, active, dryWeightPerM2, densityKgPerM3 }) {
    if (!manage()) return permissionError();
    const row = findPanelType(code);
    if (!row) return fail("Panel type not found.");
    label = clean(label);
    if (!label) return fail("Enter a panel type name.");
    if (typeof active !== "boolean") return fail("Select a status.");
    if (!validWeight(dryWeightPerM2) || !validWeight(densityKgPerM3)) return weightError();
    Object.assign(row, { label, active });
    setWeights(row, { dryWeightPerM2, densityKgPerM3 });
    if (description !== undefined) {
      const nextDescription = clean(description);
      if (nextDescription !== (row.description ?? "")) {
        row.description = nextDescription;
        applyPanelProductNames(products);
      }
    }
    return delay(catalogEntry(row));
  },
  remove(code) {
    if (!manage()) return permissionError();
    const index = rows.findIndex(row => row.code === code);
    if (index < 0) return fail("Panel type not found.");
    if (isSeeded(rows[index])) return fail("Built-in panel types are protected. Set this type to Inactive to hide it from new selections.");
    if (products.some(product => product.panelType === code) ||
        plannings.some(plan => plan.sources.some(source => source.panelType === code))) {
      return fail("This panel type is used by a product or production plan. Set it to Inactive to hide it from new selections.");
    }
    delete concreteDensity.byPanelType[code];
    rows.splice(index, 1);
    return delay({ code });
  },
};
