// Wire types catalog (MD-11): Product Master and BC Mapping read it; code and tail are fixed once saved.
import { auth } from "../auth.js";
import { findWireType, wireOptions } from "../lib/wire-types.js";
import { wireTypes as rows } from "../mock/wire-types.js";
import { delay, fail } from "./_util.js";

const clean = value => String(value ?? "").trim();
const manage = () => auth.has("settings.system_setting.manage");
const permissionError = () => fail("You do not have permission to manage wire types.");

export const wireTypes = {
  list() { return delay(rows); },
  options(query) { return delay(wireOptions(query)); },
  create(body) {
    if (!manage()) return permissionError();
    const row = {
      code: clean(body.code).toUpperCase(), label: clean(body.label), usesWireCode: body.usesWireCode === true || body.usesWireCode === "true",
      tail: clean(body.tail).toUpperCase(), active: true,
    };
    if (!/^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/.test(row.code)) return fail("Enter a wire type code using letters, numbers and underscores, starting with a letter.");
    if (!row.label) return fail("Enter a wire type name.");
    if (findWireType(row.code)) return fail(`Wire type ${row.code} already exists.`);
    if (row.usesWireCode ? !/^[A-Z]$/.test(row.tail) : !/^[A-Z][A-Z0-9]{1,3}$/.test(row.tail)) {
      return fail(row.usesWireCode ? "Enter one letter for a type that carries a wire code (e.g. W for W30)."
        : "Enter the fixed tail: 2 to 4 letters or digits, starting with a letter (e.g. N00).");
    }
    const taken = rows.find(other => other.usesWireCode === row.usesWireCode && other.tail === row.tail);
    if (taken) return fail(`Tail ${row.tail} already belongs to ${taken.code}.`);
    rows.push(row);
    return delay(row);
  },
  update(code, { label, active }) {
    if (!manage()) return permissionError();
    const row = findWireType(code);
    if (!row) return fail("Wire type not found.");
    label = clean(label);
    if (!label) return fail("Enter a wire type name.");
    if (typeof active !== "boolean") return fail("Select a status.");
    Object.assign(row, { label, active });
    return delay(row);
  },
};
