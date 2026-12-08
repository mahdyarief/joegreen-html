import { findPanelType, findPanelTypeByPrefix, panelProductName } from "../../lib/panel-types.js";
import { bcMapping } from "../../mock/bc-mapping.js";
import { usesWireCode, wireTypeFromTail, wireTypeTail } from "../../lib/wire-types.js";

export const DEFAULT_PANEL_LENGTH_STEP_MM = 50;
// Wire types come from the catalog (Product Settings → Wire Types, MD-11).
export { wireOptions } from "../../lib/wire-types.js";
export const isPatternWireType = usesWireCode;
export const getProductSource = source => ({ label: source === "BC" ? "BC" : "E-Ordering", color: source === "BC" ? "blue" : "default", isBcLinked: source === "BC" });
export const isBcItemLinkedToProduct = (product, itemNo) =>
  (product.source === "BC" && product.externalKey === itemNo) || product.bcVariantNos?.includes(itemNo);
// A BC product keeps the tail BC sent (N0B stays N0B); other products derive it from wire type and code.
export function wireTail(p) { return p.wireTail || wireTypeTail(p.wireType, p.wiredCode); }
export function generatePanelCode(p) {
  const type = findPanelType(p.panelType);
  if (!type) throw new Error(`Unknown panel type "${p.panelType}".`);
  const pad = (value, size) => String(value).padStart(size, "0");
  return `${type.productPrefix}${pad(p.thicknessMm,3)}${pad(p.diameterMm,2)}${pad(p.hollowCount,2)}${pad(p.widthMm,3)}XXXX${wireTail(p)}`;
}
export const panelSpecification = p => `${p.thicknessMm} x ${p.diameterMm} x ${p.hollowCount} x ${p.widthMm} mm (${wireTail(p)})`;

// BC dimensions are authoritative; the incoming item number may contain stale dimensions.
export function mapBcItemToProduct(item) {
  const category = item.category ?? (/^2\d{7}$/.test(item.no) ? "ACCESSORY" : "PANEL");
  const number = value => value == null || value === "" ? null : Number(value);
  const base = { category, name: item.description || item.no, description: item.description2 || item.description || "", unitOfMeasure: item.baseUOM || "", notes: item.remarks || "", source: "BC", isImported: true, externalKey: item.no, status: "DRAFT", everPublished: false, ImageUploadId: null, ImageUpload: null, concreteDensityKgPerM3: null, minPcsPerBundle: null, maxPcsPerBundle: null, deletedAt: null };
  if (category === "ACCESSORY") return { ...base, code: item.normalizedProductCode || item.no, displaySpecification: item.displaySpecification || item.description2 || "", unitWeightKg: number(item.unitWeightKg ?? item.kgPerUnit), panelType: null, grooveCount: null, wireTail: null, thicknessMm: null, diameterMm: null, hollowCount: null, widthMm: null, wireType: null, wiredCode: null, dryWeightPerM2: null, lengthStepMm: null, minLengthMm: null, maxLengthMm: null };
  const encoded = item.normalizedProductCode || item.normalizedItemCode || item.no;
  const prefix = encoded.slice(0, 2);
  const panelType = item.panelType || findPanelType(item.panel)?.code || findPanelTypeByPrefix(prefix)?.code || bcMapping.prefixes[prefix];
  const fromTail = wireTypeFromTail(encoded);
  const wireType = item.wireType || fromTail?.code || (/non[- ]?wired?/i.test(item.wiredNonWired || "") ? "NON_WIRE" : "WIRED");
  const p = { ...base, panelType, grooveCount: number(item.grooveCount), wireTail: item.wireTail ?? null, thicknessMm: number(item.thickness ?? item.thicknessMm), diameterMm: number(item.diameter ?? item.diameterMm), hollowCount: number(item.hollow ?? item.hollowCount), widthMm: number(item.width ?? item.widthMm), wireType, wiredCode: isPatternWireType(wireType) ? String(item.wiredCode ?? fromTail?.wiredCode ?? "30") : "00", dryWeightPerM2: number(item.kgPerM2 ?? item.dryWeightPerM2), lengthStepMm: number(item.lengthStepMm) ?? DEFAULT_PANEL_LENGTH_STEP_MM, minLengthMm: number(item.minLengthMm) ?? number(item.length), maxLengthMm: number(item.maxLengthMm) ?? number(item.length), unitWeightKg: null };
  if (!panelType || [p.thicknessMm,p.diameterMm,p.hollowCount,p.widthMm].some(v=>!Number.isFinite(v))) throw new Error("BC panel dimensions or wire mapping are unavailable.");
  Object.assign(p, panelProductName(p));
  p.code = generatePanelCode(p); p.displaySpecification = panelSpecification(p);
  return p;
}
