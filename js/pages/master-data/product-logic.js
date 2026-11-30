export const PANEL_PREFIX = { XS: "PX", XS_WATERPROOF: "PW", XS_L_SHAPE: "PL", XS_T_SHAPE: "PT", X3: "ZX", X3_WATERPROOF: "ZW", X3_L_SHAPE: "ZL", X3_T_SHAPE: "ZT", X2: "YX", X2_WATERPROOF: "YW", X2_L_SHAPE: "YL", X2_T_SHAPE: "YT", X1: "XX", X1_WATERPROOF: "XW", X1_L_SHAPE: "XL", X1_T_SHAPE: "XT", UL: "UX", UL_WATERPROOF: "UW", UL_L_SHAPE: "UL", UL_T_SHAPE: "UT" };
export const wireOptions = ["WIRED", "V_SHAPE", "TWELVE", "REAR", "NON_WIRE", "NON_WIRE_V", "NON_WIRE_V_GROOVE"].map((value,i) => ({ value, label: ["Wired", "V Shape", "Twelve", "Rear", "Non Wire", "Non Wire - V Edge", "Non Wire - V Groove"][i] }));
export const isPatternWireType = type => ["WIRED", "V_SHAPE", "TWELVE", "REAR"].includes(type);
export const isFixedWireType = type => ["NON_WIRE", "NON_WIRE_V", "NON_WIRE_V_GROOVE"].includes(type);
export const formatPanelTypeLabel = value => value.split("_").map(s => /^(X\d|XS|UL)$/.test(s) ? s : s.charAt(0)+s.slice(1).toLowerCase()).join(" ");
export const getProductSource = source => ({ label: source === "BC" ? "BC" : "E-Ordering", color: source === "BC" ? "blue" : "default", isBcLinked: source === "BC" });
export function wireTail(p) { return ({ WIRED: "W", V_SHAPE: "V", TWELVE: "T", REAR: "F" }[p.wireType] ? `${{ WIRED: "W", V_SHAPE: "V", TWELVE: "T", REAR: "F" }[p.wireType]}${p.wiredCode || "00"}` : { NON_WIRE: "N00", NON_WIRE_V: "NV", NON_WIRE_V_GROOVE: "N0V" }[p.wireType] ?? "N00"); }
export function generatePanelCode(p) { const pad = (v,n) => String(v).padStart(n,"0"); return `${PANEL_PREFIX[p.panelType] ?? "PX"}${pad(p.thicknessMm,3)}${pad(p.diameterMm,2)}${pad(p.hollowCount,2)}${pad(p.widthMm,3)}XXXX${wireTail(p)}`; }
export const panelSpecification = p => `${p.thicknessMm} x ${p.diameterMm} x ${p.hollowCount} x ${p.widthMm} mm (${wireTail(p)})`;

// BC dimensions are authoritative; the incoming item number may contain stale dimensions.
export function mapBcItemToProduct(item) {
  const category = item.category === "ACCESSORY" || /^2\d{7}$/.test(item.no) ? "ACCESSORY" : "PANEL";
  const number = value => value == null || value === "" ? null : Number(value);
  const base = { category, name: item.description || item.no, description: item.description2 || item.description || "", unitOfMeasure: item.baseUOM || "", notes: item.remarks || "", source: "BC", isImported: true, externalKey: item.no, status: "DRAFT", everPublished: false, ImageUploadId: null, ImageUpload: null, concreteDensityKgPerM3: null, minPcsPerBundle: null, maxPcsPerBundle: null, deletedAt: null };
  if (category === "ACCESSORY") return { ...base, code: item.normalizedProductCode || item.no, displaySpecification: item.displaySpecification || item.description2 || "", unitWeightKg: number(item.unitWeightKg ?? item.kgPerUnit), panelType: null, thicknessMm: null, diameterMm: null, hollowCount: null, widthMm: null, wireType: null, wiredCode: null, dryWeightPerM2: null, lengthStepMm: null, minLengthMm: null, maxLengthMm: null };
  const encoded = item.normalizedProductCode || item.normalizedItemCode || item.no;
  const prefix = encoded.slice(0,2), aliases = { PS:"XS",PC:"XS",ZS:"X3",ZC:"X3",YS:"X2",YC:"X2",XS:"X1",XC:"X1",US:"UL",UC:"UL" };
  const panelType = item.panelType || (PANEL_PREFIX[item.panel] ? item.panel : null) || Object.keys(PANEL_PREFIX).find(k=>PANEL_PREFIX[k]===prefix) || aliases[prefix];
  const match = encoded.match(/([WVTF])(\d{2})$/), fixed = encoded.endsWith("N0V") ? "NON_WIRE_V_GROOVE" : encoded.endsWith("NV") ? "NON_WIRE_V" : encoded.endsWith("N00") ? "NON_WIRE" : null;
  const wireType = item.wireType || fixed || (match ? { W:"WIRED",V:"V_SHAPE",T:"TWELVE",F:"REAR" }[match[1]] : /non[- ]?wired?/i.test(item.wiredNonWired || "") ? "NON_WIRE" : "WIRED");
  const p = { ...base, panelType, thicknessMm: number(item.thickness ?? item.thicknessMm), diameterMm: number(item.diameter ?? item.diameterMm), hollowCount: number(item.hollow ?? item.hollowCount), widthMm: number(item.width ?? item.widthMm), wireType, wiredCode: isPatternWireType(wireType) ? String(item.wiredCode ?? match?.[2] ?? "30") : "00", dryWeightPerM2: number(item.kgPerM2 ?? item.dryWeightPerM2), lengthStepMm: number(item.lengthStepMm) ?? 50, minLengthMm: number(item.minLengthMm) ?? number(item.length), maxLengthMm: number(item.maxLengthMm) ?? number(item.length), unitWeightKg: null };
  if (!panelType || [p.thicknessMm,p.diameterMm,p.hollowCount,p.widthMm].some(v=>!Number.isFinite(v))) throw new Error("BC panel dimensions or wire mapping are unavailable.");
  p.code = generatePanelCode(p); p.displaySpecification = panelSpecification(p);
  return p;
}
